/**
 * YouTube Cartoon Runner - Content Script (Manifest V3)
 * Renders an animated pixel-art companion along the YouTube progress bar.
 */

(() => {
  "use strict";

  const DEFAULT_SETTINGS = {
    enabled: true,
    characterId: "pixel_knight",
    size: "medium",
    speedMultiplier: 1.0,
    animationScale: 1.0,
    verticalOffset: 0,
    horizontalOffset: 0,
    showInFullscreen: true,
    showInTheater: true,
    showDuringAds: false,
    enableShadow: true,
    enableCelebration: true,
    hideWithControls: true
  };

  const SIZE_MAP = {
    small: 40,
    medium: 56,
    large: 72
  };

  let settings = { ...DEFAULT_SETTINGS };
  let builtInCharacters = [];
  let customCharacters = [];
  let activeChar = null;

  let playerEl = null;
  let videoEl = null;
  let progressBarEl = null;
  let chromeBottomEl = null;
  let wrapperEl = null;
  let spriteImg = null;

  let rafId = null;
  let resizeObserver = null;
  let domObserver = null;

  let currentAnimState = ""; // "run" | "idle" | "celebrate"
  let lastVideoTime = 0;
  let reverseUntil = 0;
  let isBuffering = false;
  let lastTransform = "";

  // ---------------------------------------------------------------------------
  // Initialization & Data Loading
  // ---------------------------------------------------------------------------
  async function loadCharactersDb() {
    if (builtInCharacters.length > 0) return builtInCharacters;
    try {
      const url = chrome.runtime.getURL("data/characters.json");
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      builtInCharacters = await res.json();
    } catch (err) {
      console.warn("[YouTube Cartoon Runner] Failed to load characters.json:", err);
      builtInCharacters = [];
    }
    return builtInCharacters;
  }

  function loadCustomCharacters() {
    return new Promise((resolve) => {
      chrome.storage.local.get({ customCharacters: [] }, (items) => {
        customCharacters = Array.isArray(items.customCharacters) ? items.customCharacters : [];
        resolve(customCharacters);
      });
    });
  }

  function getAllCharacters() {
    return [...builtInCharacters, ...customCharacters];
  }

  function resolveAssetUrl(pathOrUrl) {
    if (!pathOrUrl) return "";
    if (
      pathOrUrl.startsWith("data:") ||
      pathOrUrl.startsWith("http://") ||
      pathOrUrl.startsWith("https://")
    ) {
      return pathOrUrl;
    }
    return chrome.runtime.getURL(pathOrUrl);
  }

  function resolveActiveCharacter() {
    const all = getAllCharacters();
    if (!all.length) {
      activeChar = null;
      return null;
    }
    const found = all.find((c) => c.id === settings.characterId);
    activeChar = found || all[0];
    return activeChar;
  }

  function loadSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
        settings = { ...DEFAULT_SETTINGS, ...items };
        resolve(settings);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // DOM & Player Attachment
  // ---------------------------------------------------------------------------
  function findPlayerElements() {
    const player =
      document.querySelector("#movie_player") ||
      document.querySelector(".html5-video-player");
    if (!player) return null;

    const video = player.querySelector("video.html5-main-video") || player.querySelector("video");
    const progressBar = player.querySelector(".ytp-progress-bar");
    const chromeBottom = player.querySelector(".ytp-chrome-bottom");
    if (!video || !progressBar) return null;

    return { player, video, progressBar, chromeBottom };
  }

  function removeExistingRunner() {
    const existing = document.querySelectorAll("#ytcr-runner-wrapper");
    existing.forEach((el) => el.remove());
    wrapperEl = null;
    spriteImg = null;
    lastTransform = "";
    currentAnimState = "";
  }

  function ensureRunnerDom(player) {
    // Prevent duplicates
    const existing = player.querySelector("#ytcr-runner-wrapper");
    if (existing && spriteImg && existing.contains(spriteImg)) {
      wrapperEl = existing;
      return;
    }

    removeExistingRunner();

    wrapperEl = document.createElement("div");
    wrapperEl.id = "ytcr-runner-wrapper";
    wrapperEl.setAttribute("aria-hidden", "true");

    spriteImg = document.createElement("img");
    spriteImg.className = "ytcr-character-sprite";
    spriteImg.alt = "";
    spriteImg.draggable = false;

    wrapperEl.appendChild(spriteImg);
    player.appendChild(wrapperEl);
    applySpriteStyling();
  }

  function getComputedCharSize() {
    const base = SIZE_MAP[settings.size] || SIZE_MAP.medium;
    const scale = Number(settings.animationScale) || 1.0;
    return Math.round(base * Math.min(1.6, Math.max(0.6, scale)));
  }

  function applySpriteStyling() {
    if (!spriteImg) return;
    const pxSize = getComputedCharSize();
    spriteImg.style.width = `${pxSize}px`;
    spriteImg.style.height = `${pxSize}px`;
    spriteImg.classList.toggle("ytcr-shadow", Boolean(settings.enableShadow));
    const isSmooth = Boolean(activeChar && activeChar.isCustom && activeChar.pixelated === false);
    spriteImg.classList.toggle("ytcr-smooth", isSmooth);
  }

  function setSpriteAnimation(state) {
    if (!spriteImg || !activeChar) return;
    if (currentAnimState === state && spriteImg.dataset.charId === activeChar.id) {
      return;
    }

    let relPath = activeChar.runningGif;
    if (state === "idle" && activeChar.idleGif) {
      relPath = activeChar.idleGif;
    } else if (state === "celebrate" && activeChar.celebrationGif) {
      relPath = activeChar.celebrationGif;
    }

    const url = resolveAssetUrl(relPath);
    if (spriteImg.src !== url) {
      spriteImg.src = url;
    }
    spriteImg.dataset.charId = activeChar.id;
    currentAnimState = state;
  }

  // ---------------------------------------------------------------------------
  // State Checks (Ads, Fullscreen, Theater, Visibility)
  // ---------------------------------------------------------------------------
  function isAdPlaying(player) {
    return (
      player.classList.contains("ad-showing") ||
      player.classList.contains("ad-interrupting")
    );
  }

  function isFullscreenMode(player) {
    return (
      Boolean(document.fullscreenElement) ||
      player.classList.contains("ytp-fullscreen")
    );
  }

  function isTheaterMode(player) {
    const flexy = player.closest("ytd-watch-flexy");
    return Boolean(flexy && flexy.hasAttribute("theater"));
  }

  function arePlayerControlsHidden(player) {
    if (
      player.classList.contains("ytp-autohide") ||
      player.classList.contains("ytp-autohide-active")
    ) {
      return true;
    }
    const bar = chromeBottomEl && chromeBottomEl.isConnected
      ? chromeBottomEl
      : player.querySelector(".ytp-chrome-bottom");
    if (bar) {
      chromeBottomEl = bar;
      const cs = window.getComputedStyle(bar);
      if (
        cs.display === "none" ||
        cs.visibility === "hidden" ||
        parseFloat(cs.opacity) <= 0.05
      ) {
        return true;
      }
    }
    return false;
  }

  function shouldShowRunner() {
    if (!settings.enabled || !activeChar || !playerEl || !videoEl || !progressBarEl) {
      return false;
    }
    if (settings.hideWithControls && arePlayerControlsHidden(playerEl)) {
      return false;
    }
    if (!settings.showDuringAds && isAdPlaying(playerEl)) {
      return false;
    }
    if (!settings.showInFullscreen && isFullscreenMode(playerEl)) {
      return false;
    }
    if (!settings.showInTheater && isTheaterMode(playerEl)) {
      return false;
    }
    const barRect = progressBarEl.getBoundingClientRect();
    if (barRect.width <= 10 || barRect.height <= 0) {
      return false;
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Main Animation & Positioning Loop (requestAnimationFrame)
  // ---------------------------------------------------------------------------
  function updateFrame() {
    if (!wrapperEl || !spriteImg) {
      rafId = null;
      return;
    }

    if (!shouldShowRunner()) {
      wrapperEl.classList.add("ytcr-hidden");
      rafId = requestAnimationFrame(updateFrame);
      return;
    }

    wrapperEl.classList.remove("ytcr-hidden");

    const now = performance.now();
    const duration = videoEl.duration;
    const currentTime = videoEl.currentTime || 0;

    // Detect backward seeking
    if (currentTime < lastVideoTime - 0.2) {
      reverseUntil = now + 380;
    }
    lastVideoTime = currentTime;

    spriteImg.classList.toggle("ytcr-facing-left", now < reverseUntil);

    // Determine animation state
    let nextState = "idle";
    if (videoEl.ended) {
      nextState = settings.enableCelebration ? "celebrate" : "idle";
    } else if (videoEl.paused || isBuffering || videoEl.readyState < 2) {
      nextState = "idle";
    } else {
      nextState = "run";
    }
    setSpriteAnimation(nextState);

    // Compute progress ratio
    let ratio = 0;
    if (Number.isFinite(duration) && duration > 0) {
      const speed = Number(settings.speedMultiplier) || 1.0;
      ratio = Math.min(1, Math.max(0, (currentTime / duration) * speed));
    }

    // Position feet directly above the YouTube progress bar
    const playerRect = playerEl.getBoundingClientRect();
    const barRect = progressBarEl.getBoundingClientRect();
    const charSize = getComputedCharSize();

    const barLeft = barRect.left - playerRect.left;
    const barTop = barRect.top - playerRect.top;
    const rawX = barLeft + ratio * barRect.width - charSize / 2 + (Number(settings.horizontalOffset) || 0);

    // Keep character within player horizontal bounds
    const minX = barLeft - charSize * 0.25;
    const maxX = barLeft + barRect.width - charSize * 0.75;
    const clampedX = Math.min(maxX, Math.max(minX, rawX));

    // Align character feet (bottom of sprite) with top of progress bar
    const y = barTop - charSize + 4 + (Number(settings.verticalOffset) || 0);

    const transform = `translate3d(${clampedX.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (transform !== lastTransform) {
      wrapperEl.style.transform = transform;
      lastTransform = transform;
    }

    rafId = requestAnimationFrame(updateFrame);
  }

  function startLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(updateFrame);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Video Event Binding & Player Lifecycle
  // ---------------------------------------------------------------------------
  function bindVideoEvents(video) {
    const onWaiting = () => { isBuffering = true; };
    const onPlaying = () => { isBuffering = false; };
    const onSeeked = () => {
      if (video.currentTime < lastVideoTime - 0.15) {
        reverseUntil = performance.now() + 380;
      }
      lastVideoTime = video.currentTime;
    };

    video.addEventListener("waiting", onWaiting, { passive: true });
    video.addEventListener("playing", onPlaying, { passive: true });
    video.addEventListener("canplay", onPlaying, { passive: true });
    video.addEventListener("seeked", onSeeked, { passive: true });
  }

  function attachToPlayer() {
    const found = findPlayerElements();
    if (!found) return false;

    const isSamePlayer = playerEl === found.player && videoEl === found.video;
    playerEl = found.player;
    videoEl = found.video;
    progressBarEl = found.progressBar;
    chromeBottomEl = found.chromeBottom;

    ensureRunnerDom(playerEl);

    if (!isSamePlayer) {
      lastVideoTime = videoEl.currentTime || 0;
      isBuffering = false;
      bindVideoEvents(videoEl);

      if (resizeObserver) resizeObserver.disconnect();
      resizeObserver = new ResizeObserver(() => {
        lastTransform = "";
      });
      resizeObserver.observe(playerEl);
    }

    startLoop();
    return true;
  }

  function observeForPlayer() {
    if (domObserver) domObserver.disconnect();
    let timer = null;
    domObserver = new MutationObserver(() => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (!playerEl || !document.contains(playerEl) || !document.querySelector("#ytcr-runner-wrapper")) {
          attachToPlayer();
        }
      }, 250);
    });

    domObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  // ---------------------------------------------------------------------------
  // Storage & Navigation Listeners
  // ---------------------------------------------------------------------------
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "sync") {
      for (const [key, change] of Object.entries(changes)) {
        settings[key] = change.newValue;
      }
      resolveActiveCharacter();
      applySpriteStyling();
      currentAnimState = ""; // force refresh on next frame
      lastTransform = "";
    } else if (areaName === "local" && changes.customCharacters) {
      customCharacters = Array.isArray(changes.customCharacters.newValue)
        ? changes.customCharacters.newValue
        : [];
      resolveActiveCharacter();
      applySpriteStyling();
      currentAnimState = "";
      lastTransform = "";
    }
  });

  window.addEventListener("yt-navigate-finish", () => {
    setTimeout(attachToPlayer, 150);
  });
  window.addEventListener("yt-page-data-updated", () => {
    setTimeout(attachToPlayer, 150);
  });
  window.addEventListener("popstate", () => {
    setTimeout(attachToPlayer, 200);
  });

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  async function init() {
    await Promise.all([loadSettings(), loadCharactersDb(), loadCustomCharacters()]);
    resolveActiveCharacter();
    if (!attachToPlayer()) {
      observeForPlayer();
    } else {
      observeForPlayer();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
