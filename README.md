<div align="center">
  <img src="assets/logo.png" alt="YouTube Cartoon Runner Logo" width="112" height="112" />

  <h1>YouTube Cartoon Runner</h1>

  <p>
    A lightweight <strong>Manifest V3</strong> browser extension for Chrome and Microsoft Edge that places an animated pixel-art companion along the bottom of the YouTube video player, running smoothly in sync with video playback progress.
  </p>

  <p>
    <a href="https://github.com/dharanpirla0607-lang/YouTube-Cartoon-Runner/releases/latest">
      <img src="https://img.shields.io/badge/Release-v1.0.0-7c3aed?style=for-the-badge&logo=github&logoColor=white" alt="Release v1.0.0" />
    </a>
    <img src="https://img.shields.io/badge/Manifest-V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Characters-60-ff5252?style=for-the-badge" alt="60 Characters" />
    <img src="https://img.shields.io/badge/Animated%20GIFs-180-00c853?style=for-the-badge" alt="180 Animated GIFs" />
  </p>

  <p>
    <img src="characters/original/pixel_knight.gif" alt="Pixel Knight" width="56" />
    <img src="characters/anime/naruto.gif" alt="Naruto" width="56" />
    <img src="characters/gaming/super_mario.gif" alt="Super Mario" width="56" />
    <img src="characters/cartoon/pikachu.gif" alt="Pikachu" width="56" />
    <img src="characters/super/spider_man.gif" alt="Spider-Man" width="56" />
    <img src="characters/original/cyber_ninja.gif" alt="Cyber Ninja" width="56" />
  </p>
</div>

---

## Languages & Technologies Used

<p>
  <img src="https://img.shields.io/badge/JavaScript-58.8%25-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/CSS3-25.1%25-1572B6?style=flat-square&logo=css3&logoColor=white" alt="CSS3" />
  <img src="https://img.shields.io/badge/HTML5-16.1%25-E34F26?style=flat-square&logo=html5&logoColor=white" alt="HTML5" />
  <img src="https://img.shields.io/badge/JSON-Character%20Catalog-000000?style=flat-square&logo=json&logoColor=white" alt="JSON" />
  <img src="https://img.shields.io/badge/Chrome%20Extensions-Manifest%20V3-4285F4?style=flat-square&logo=googlechrome&logoColor=white" alt="Chrome Extensions" />
  <img src="https://img.shields.io/badge/Microsoft%20Edge-Compatible-0078D7?style=flat-square&logo=microsoftedge&logoColor=white" alt="Microsoft Edge" />
</p>

| Language / Format | Share (Code) | Files | Purpose |
| :--- | :---: | :---: | :--- |
| **JavaScript** | `58.8%` | 3 | Content script sync loop (`content.js`), service worker (`background.js`), popup UI logic (`popup/popup.js`) |
| **CSS3** | `25.1%` | 2 | Player overlay positioning (`style.css`) and glassmorphism popup styling (`popup/popup.css`) |
| **HTML5** | `16.1%` | 1 | Extension popup markup (`popup/popup.html`) |
| **JSON** | Data | 2 | Extension configuration (`manifest.json`) and character database (`data/characters.json`) |

---

## Features

- **60 Animated Pixel-Art Characters** across **5 categories** (**Cartoon**, **Anime**, **Gaming**, **Original**, **Super**).
- **180 Genuine Animated GIFs**: Every character includes a running cycle, an idle breathing/blink animation, and a celebration jump animation.
- **Smart Playback Sync**:
  - Runs along the progress bar during playback using `requestAnimationFrame`.
  - Switches to idle animation when paused or buffering.
  - Faces left briefly when seeking backward.
  - Jumps and celebrates when the video ends.
  - Automatically hides during ads (configurable), respects fullscreen and theater mode toggles, and survives YouTube SPA navigation.
- **Dark Gaming Popup UI**: Glassmorphism popup with search, category filters, live animation state preview (`Run`, `Idle`, `Win`), and persistent `chrome.storage.sync` settings.

---

## Character Roster

| Category | Count | Characters |
| :--- | :---: | :--- |
| **Cartoon** | 12 | Doraemon, Nobita, Shinchan, Pikachu, SpongeBob, Tom, Jerry, Bugs Bunny, Mickey Mouse, Donald Duck, Scooby-Doo, Minion |
| **Anime** | 10 | Naruto, Goku, Vegeta, Luffy, Zoro, Ichigo, Tanjiro, Gojo, Sailor Moon, Totoro |
| **Gaming** | 12 | Super Mario, Luigi, Princess Peach, Yoshi, Sonic, Tails, Knuckles, Kirby, Link, Steve, Creeper, Pac-Man |
| **Original** | 14 | Pixel Knight, Cyber Ninja, Little Wizard, Cute Robot, Pixel Girl, Pixel Boy, Space Explorer, Red Panda, Fox, Cat, Dog, Dragon, Ghost, Alien |
| **Super** | 12 | Dr. Doom, Iron Man, Spider-Man, Batman, Deadpool, Wolverine, Superman, Captain America, Thanos, Venom, Doctor Strange, Black Panther |

---

## Installation (Chrome & Microsoft Edge)

### Download Latest Release
1. Download **`YouTube-Cartoon-Runner.zip`** from the [Releases page](https://github.com/dharanpirla0607-lang/YouTube-Cartoon-Runner/releases/latest) and extract it.
2. Open your browser's extensions page:
   - **Chrome**: `chrome://extensions/`
   - **Microsoft Edge**: `edge://extensions/`
3. Enable **Developer mode** (top-right in Chrome, bottom-left/top-right in Edge).
4. Click **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).
5. Pin **YouTube Cartoon Runner** to your toolbar and open any YouTube video!

---

## Testing Checklist

1. **Normal Playback**: Open any YouTube video; verify the character runs smoothly from left to right above the progress bar without blocking controls.
2. **Pause & Resume**: Pause the video; the character switches to its idle animation and stops moving. Resume to continue running.
3. **Seeking**: Click or scrub backward on the timeline; the character briefly flips left and repositions cleanly. Scrub forward to jump ahead.
4. **Video Completion**: Seek near the end of a video and let it finish; the character performs its celebration jump.
5. **Display Modes**: Toggle **Theater mode** (`t`) and **Fullscreen** (`f`); verify the character stays aligned with the progress bar and respects your popup visibility settings.
6. **YouTube SPA Navigation**: Click another video from recommendations; verify the character attaches cleanly with no duplicate sprites.
7. **Live Settings & Persistence**: Change character, size, speed, or offsets in the popup; verify instant updates on YouTube and persistence after restarting the browser.

---

## Adding New Characters

You can add new characters without modifying any core extension code:

1. Place your transparent, right-facing animated GIFs in `characters/<category>/`:
   - `<id>.gif` (running cycle)
   - `<id>_idle.gif` (optional idle animation)
   - `<id>_celebrate.gif` (optional celebration animation)
2. Add an entry to `data/characters.json`:
   ```json
   {
     "id": "my_character",
     "name": "My Character",
     "category": "Original",
     "runningGif": "characters/original/my_character.gif",
     "idleGif": "characters/original/my_character_idle.gif",
     "celebrationGif": "characters/original/my_character_celebrate.gif",
     "previewImage": "characters/original/my_character.gif",
     "width": 64,
     "height": 64,
     "description": "Custom pixel companion."
   }
   ```
3. Reload the extension in `chrome://extensions/` — the new character appears automatically in the popup gallery.

---

## Project Structure

```text
YouTube-Cartoon-Runner/
├── assets/
│   ├── icons/              # 16x16, 32x32, 48x48, 128x128 extension icons
│   └── logo.png            # Extension logo
├── characters/
│   ├── anime/              # 10 anime characters (30 GIFs)
│   ├── cartoon/            # 12 cartoon characters (36 GIFs)
│   ├── gaming/             # 12 gaming characters (36 GIFs)
│   ├── original/           # 14 original characters (42 GIFs)
│   └── super/              # 12 super characters (36 GIFs)
├── data/
│   └── characters.json     # Character metadata catalog
├── popup/
│   ├── popup.html          # Popup markup
│   ├── popup.css           # Glassmorphism dark theme styles
│   └── popup.js            # Search, filters, preview & storage sync
├── background.js           # Manifest V3 service worker
├── content.js              # YouTube player integration & sync loop
├── style.css               # Player overlay styles
└── manifest.json           # Extension manifest (v3)
```

---

## Legal Note

All included sprites are original fan-inspired pixel artwork created specifically for this extension. No commercial game or cartoon sprites were extracted or redistributed, and no official affiliation is claimed.
