/**
 * YouTube Cartoon Runner - Background Service Worker (Manifest V3)
 * Initializes default settings in chrome.storage.sync on install/update.
 */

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

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(null, (existing) => {
    const toSet = {};
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (existing[key] === undefined) {
        toSet[key] = value;
      }
    }
    if (Object.keys(toSet).length > 0) {
      chrome.storage.sync.set(toSet);
    }
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === "RESET_SETTINGS") {
    chrome.storage.sync.set(DEFAULT_SETTINGS, () => {
      sendResponse({ ok: true, settings: DEFAULT_SETTINGS });
    });
    return true;
  }
  return false;
});
