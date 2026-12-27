/**
 * YouTube Cartoon Runner - Popup UI Controller
 * Manages character gallery, search/category filters, live preview, and chrome.storage.sync settings.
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

  const MAX_CUSTOM_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

  let settings = { ...DEFAULT_SETTINGS };
  let builtInCharacters = [];
  let customCharacters = [];
  let characters = [];
  let activeCategory = "All";
  let searchQuery = "";
  let previewedChar = null;
  let previewState = "run"; // "run" | "idle" | "celebrate"
  let toastTimer = null;

  // DOM References
  const el = {
    toggleEnabled: document.getElementById("toggle-enabled"),
    charCountBadge: document.getElementById("char-count-badge"),
    heroPreviewImg: document.getElementById("hero-preview-img"),
    heroCategory: document.getElementById("hero-category"),
    heroName: document.getElementById("hero-name"),
    heroDesc: document.getElementById("hero-desc"),
    heroSelectBtn: document.getElementById("hero-select-btn"),
    heroSelectLabel: document.getElementById("hero-select-label"),
    searchInput: document.getElementById("search-input"),
    categoryBar: document.getElementById("category-bar"),
    characterGrid: document.getElementById("character-grid"),
    emptyState: document.getElementById("empty-state"),
    sizeControl: document.getElementById("size-control"),
    speedRange: document.getElementById("speed-range"),
    speedValue: document.getElementById("speed-value"),
    scaleRange: document.getElementById("scale-range"),
    scaleValue: document.getElementById("scale-value"),
    voffsetRange: document.getElementById("voffset-range"),
    voffsetValue: document.getElementById("voffset-value"),
    hoffsetRange: document.getElementById("hoffset-range"),
    hoffsetValue: document.getElementById("hoffset-value"),
    toggleFullscreen: document.getElementById("toggle-fullscreen"),
    toggleTheater: document.getElementById("toggle-theater"),
    toggleAds: document.getElementById("toggle-ads"),
    toggleShadow: document.getElementById("toggle-shadow"),
    toggleCelebration: document.getElementById("toggle-celebration"),
    toggleHideControls: document.getElementById("toggle-hide-controls"),
    resetBtn: document.getElementById("reset-btn"),
    customForm: document.getElementById("custom-char-form"),
    customName: document.getElementById("custom-name"),
    customDesc: document.getElementById("custom-desc"),
    customRunFile: document.getElementById("custom-run-file"),
    customRunPreview: document.getElementById("custom-run-preview"),
    customIdleFile: document.getElementById("custom-idle-file"),
    customWinFile: document.getElementById("custom-win-file"),
    customPixelated: document.getElementById("custom-pixelated"),
    customError: document.getElementById("custom-error"),
    customList: document.getElementById("custom-list"),
    customEmpty: document.getElementById("custom-empty"),
    toast: document.getElementById("toast")
  };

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

  function rebuildCharacterList() {
    characters = [...builtInCharacters, ...customCharacters];
    const customNote = customCharacters.length ? ` (${customCharacters.length} custom)` : "";
    el.charCountBadge.textContent = `${characters.length} Companions${customNote}`;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (file.size > MAX_CUSTOM_FILE_BYTES) {
        reject(new Error(`"${file.name}" exceeds 2 MB limit.`));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
      reader.readAsDataURL(file);
    });
  }

  function showCustomError(msg) {
    if (!msg) {
      el.customError.textContent = "";
      el.customError.classList.add("hidden");
      return;
    }
    el.customError.textContent = msg;
    el.customError.classList.remove("hidden");
  }

  function saveCustomCharacters(list) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ customCharacters: list }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message || "Storage limit reached."));
          return;
        }
        customCharacters = list;
        rebuildCharacterList();
        resolve();
      });
    });
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 1600);
  }

  function saveSetting(patch, toastMsg = "") {
    settings = { ...settings, ...patch };
    chrome.storage.sync.set(patch, () => {
      if (toastMsg) showToast(toastMsg);
    });
  }

  function getGifForState(char, state) {
    if (state === "idle" && char.idleGif) return char.idleGif;
    if (state === "celebrate" && char.celebrationGif) return char.celebrationGif;
    return char.runningGif;
  }

  // ---------------------------------------------------------------------------
  // Render Hero Card
  // ---------------------------------------------------------------------------
  function renderHero() {
    if (!previewedChar) return;
    const rel = getGifForState(previewedChar, previewState);
    el.heroPreviewImg.src = resolveAssetUrl(rel);
    el.heroPreviewImg.classList.toggle(
      "is-smooth",
      Boolean(previewedChar.isCustom && previewedChar.pixelated === false)
    );
    el.heroCategory.textContent = previewedChar.category;
    el.heroName.textContent = previewedChar.name;
    el.heroDesc.textContent = previewedChar.description || "";

    const isSelected = previewedChar.id === settings.characterId;
    el.heroSelectBtn.classList.toggle("is-active", isSelected);
    el.heroSelectLabel.textContent = isSelected ? "Active Companion" : "Select Character";
  }

  // ---------------------------------------------------------------------------
  // Render Gallery Grid
  // ---------------------------------------------------------------------------
  function renderGallery() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = characters.filter((c) => {
      const catOk = activeCategory === "All" || c.category === activeCategory;
      const searchOk = !q || c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });

    el.characterGrid.innerHTML = "";
    el.emptyState.classList.toggle("hidden", filtered.length > 0);

    const frag = document.createDocumentFragment();
    for (const ch of filtered) {
      const card = document.createElement("div");
      card.className = "char-card";
      if (ch.id === settings.characterId) {
        card.classList.add("selected");
      }

      const img = document.createElement("img");
      img.src = resolveAssetUrl(ch.runningGif);
      img.alt = ch.name;
      img.loading = "lazy";
      if (ch.isCustom && ch.pixelated === false) {
        img.classList.add("is-smooth");
      }

      const name = document.createElement("div");
      name.className = "char-card-name";
      name.textContent = ch.name;

      const cat = document.createElement("div");
      cat.className = "char-card-cat";
      cat.textContent = ch.category;

      card.append(img, name, cat);
      if (ch.isCustom) {
        const badge = document.createElement("span");
        badge.className = "char-card-badge";
        badge.textContent = "Custom";
        card.appendChild(badge);
      }
      card.addEventListener("click", () => {
        previewedChar = ch;
        saveSetting({ characterId: ch.id }, `${ch.name} selected!`);
        renderHero();
        renderGallery();
      });

      frag.appendChild(card);
    }

    el.characterGrid.appendChild(frag);
  }

  // ---------------------------------------------------------------------------
  // Render Custom Character List
  // ---------------------------------------------------------------------------
  function renderCustomList() {
    el.customList.innerHTML = "";
    el.customEmpty.classList.toggle("hidden", customCharacters.length > 0);

    for (const ch of customCharacters) {
      const row = document.createElement("div");
      row.className = "custom-item";

      const img = document.createElement("img");
      img.src = resolveAssetUrl(ch.runningGif);
      img.alt = ch.name;
      if (ch.pixelated !== false) {
        img.classList.add("is-pixelated");
      }

      const meta = document.createElement("div");
      meta.className = "custom-item-meta";
      const name = document.createElement("div");
      name.className = "custom-item-name";
      name.textContent = ch.name;
      const desc = document.createElement("div");
      desc.className = "custom-item-desc";
      desc.textContent = ch.description || "Custom companion";
      meta.append(name, desc);

      const actions = document.createElement("div");
      actions.className = "custom-item-actions";

      const useBtn = document.createElement("button");
      useBtn.type = "button";
      useBtn.className = "btn-mini";
      useBtn.textContent = ch.id === settings.characterId ? "Active" : "Use";
      useBtn.addEventListener("click", () => {
        previewedChar = ch;
        saveSetting({ characterId: ch.id }, `${ch.name} selected!`);
        renderHero();
        renderGallery();
        renderCustomList();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-mini danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        const nextList = customCharacters.filter((item) => item.id !== ch.id);
        await saveCustomCharacters(nextList);
        if (settings.characterId === ch.id) {
          saveSetting({ characterId: "pixel_knight" });
          previewedChar = characters.find((c) => c.id === "pixel_knight") || characters[0];
        } else if (previewedChar && previewedChar.id === ch.id) {
          previewedChar = characters.find((c) => c.id === settings.characterId) || characters[0];
        }
        renderHero();
        renderGallery();
        renderCustomList();
        showToast(`${ch.name} deleted`);
      });

      actions.append(useBtn, delBtn);
      row.append(img, meta, actions);
      el.customList.appendChild(row);
    }
  }

  // ---------------------------------------------------------------------------
  // Render Settings Controls
  // ---------------------------------------------------------------------------
  function renderSettings() {
    el.toggleEnabled.checked = Boolean(settings.enabled);

    el.sizeControl.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.size === settings.size);
    });

    el.speedRange.value = settings.speedMultiplier;
    el.speedValue.textContent = `${Number(settings.speedMultiplier).toFixed(1)}x`;

    el.scaleRange.value = settings.animationScale;
    el.scaleValue.textContent = `${Number(settings.animationScale).toFixed(2)}x`;

    el.voffsetRange.value = settings.verticalOffset;
    el.voffsetValue.textContent = `${settings.verticalOffset}px`;

    el.hoffsetRange.value = settings.horizontalOffset;
    el.hoffsetValue.textContent = `${settings.horizontalOffset}px`;

    el.toggleFullscreen.checked = Boolean(settings.showInFullscreen);
    el.toggleTheater.checked = Boolean(settings.showInTheater);
    el.toggleAds.checked = Boolean(settings.showDuringAds);
    el.toggleShadow.checked = Boolean(settings.enableShadow);
    el.toggleCelebration.checked = Boolean(settings.enableCelebration);
    el.toggleHideControls.checked = Boolean(settings.hideWithControls);
  }

  // ---------------------------------------------------------------------------
  // Event Binding
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Main Tabs
    document.querySelectorAll(".main-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        document.querySelectorAll(".main-tab").forEach((t) => t.classList.toggle("active", t === tab));
        document.getElementById("tab-gallery").classList.toggle("active", target === "gallery");
        document.getElementById("tab-custom").classList.toggle("active", target === "custom");
        document.getElementById("tab-settings").classList.toggle("active", target === "settings");
      });
    });

    // Preview State Pills
    document.querySelectorAll(".state-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        previewState = pill.dataset.state;
        document.querySelectorAll(".state-pill").forEach((p) => p.classList.toggle("active", p === pill));
        renderHero();
      });
    });

    // Hero Select Button
    el.heroSelectBtn.addEventListener("click", () => {
      if (!previewedChar) return;
      saveSetting({ characterId: previewedChar.id }, `${previewedChar.name} activated!`);
      renderHero();
      renderGallery();
    });

    // Search
    el.searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderGallery();
    });

    // Categories
    el.categoryBar.querySelectorAll(".cat-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeCategory = chip.dataset.category;
        el.categoryBar.querySelectorAll(".cat-chip").forEach((c) => c.classList.toggle("active", c === chip));
        renderGallery();
      });
    });

    // Master Toggle
    el.toggleEnabled.addEventListener("change", (e) => {
      saveSetting({ enabled: e.target.checked }, e.target.checked ? "Runner enabled" : "Runner paused");
    });

    // Size Segmented Control
    el.sizeControl.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveSetting({ size: btn.dataset.size });
        renderSettings();
      });
    });

    // Sliders
    el.speedRange.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      el.speedValue.textContent = `${val.toFixed(1)}x`;
      saveSetting({ speedMultiplier: val });
    });

    el.scaleRange.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      el.scaleValue.textContent = `${val.toFixed(2)}x`;
      saveSetting({ animationScale: val });
    });

    el.voffsetRange.addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10);
      el.voffsetValue.textContent = `${val}px`;
      saveSetting({ verticalOffset: val });
    });

    el.hoffsetRange.addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10);
      el.hoffsetValue.textContent = `${val}px`;
      saveSetting({ horizontalOffset: val });
    });

    // Toggles
    el.toggleFullscreen.addEventListener("change", (e) => saveSetting({ showInFullscreen: e.target.checked }));
    el.toggleTheater.addEventListener("change", (e) => saveSetting({ showInTheater: e.target.checked }));
    el.toggleAds.addEventListener("change", (e) => saveSetting({ showDuringAds: e.target.checked }));
    el.toggleShadow.addEventListener("change", (e) => saveSetting({ enableShadow: e.target.checked }));
    el.toggleCelebration.addEventListener("change", (e) => saveSetting({ enableCelebration: e.target.checked }));
    el.toggleHideControls.addEventListener("change", (e) => saveSetting({ hideWithControls: e.target.checked }));

    // Custom character file preview
    el.customRunFile.addEventListener("change", async () => {
      showCustomError("");
      const file = el.customRunFile.files && el.customRunFile.files[0];
      if (!file) {
        el.customRunPreview.classList.add("hidden");
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        el.customRunPreview.src = dataUrl;
        el.customRunPreview.classList.remove("hidden");
      } catch (err) {
        el.customRunPreview.classList.add("hidden");
        showCustomError(err.message);
      }
    });

    // Custom character form submit
    el.customForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showCustomError("");

      const name = el.customName.value.trim();
      if (!name) {
        showCustomError("Please enter a character name.");
        return;
      }

      const runFile = el.customRunFile.files && el.customRunFile.files[0];
      if (!runFile) {
        showCustomError("Please choose a running GIF or image.");
        return;
      }

      try {
        const runData = await readFileAsDataUrl(runFile);
        const idleFile = el.customIdleFile.files && el.customIdleFile.files[0];
        const winFile = el.customWinFile.files && el.customWinFile.files[0];
        const idleData = idleFile ? await readFileAsDataUrl(idleFile) : runData;
        const winData = winFile ? await readFileAsDataUrl(winFile) : runData;

        const newChar = {
          id: `custom_${Date.now()}`,
          name,
          category: "Custom",
          isCustom: true,
          pixelated: Boolean(el.customPixelated.checked),
          runningGif: runData,
          idleGif: idleData,
          celebrationGif: winData,
          previewImage: runData,
          width: 64,
          height: 64,
          description: el.customDesc.value.trim() || "Custom uploaded companion."
        };

        await saveCustomCharacters([...customCharacters, newChar]);
        previewedChar = newChar;
        saveSetting({ characterId: newChar.id }, `${newChar.name} added!`);

        el.customForm.reset();
        el.customRunPreview.classList.add("hidden");

        renderHero();
        renderGallery();
        renderCustomList();
      } catch (err) {
        showCustomError(err.message || "Could not save custom character.");
      }
    });

    // Reset
    el.resetBtn.addEventListener("click", () => {
      chrome.storage.sync.set(DEFAULT_SETTINGS, () => {
        settings = { ...DEFAULT_SETTINGS };
        previewedChar = characters.find((c) => c.id === settings.characterId) || characters[0];
        renderSettings();
        renderHero();
        renderGallery();
        showToast("Settings reset to defaults");
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  async function init() {
    const [loadedSettings, dbRes, localRes] = await Promise.all([
      new Promise((resolve) => chrome.storage.sync.get(DEFAULT_SETTINGS, resolve)),
      fetch(chrome.runtime.getURL("data/characters.json")).then((r) => r.json()),
      new Promise((resolve) => chrome.storage.local.get({ customCharacters: [] }, resolve))
    ]);

    settings = { ...DEFAULT_SETTINGS, ...loadedSettings };
    builtInCharacters = dbRes;
    customCharacters = Array.isArray(localRes.customCharacters) ? localRes.customCharacters : [];
    rebuildCharacterList();

    previewedChar = characters.find((c) => c.id === settings.characterId) || characters[0];

    bindEvents();
    renderSettings();
    renderHero();
    renderGallery();
    renderCustomList();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
