# QueuePilot

**A clean, sequential download queue for Chrome.** Scan supported game pages, select the file-host links you need, and let Chrome download one file at a time while you continue using other tabs.

![QueuePilot dashboard preview](docs/dashboard-preview.png)

A matching minimalist toolbar popup is previewed in [docs/popup-preview.png](docs/popup-preview.png).

> **Status:** v3.9.0 · Chrome Manifest V3 · Unpacked extension · No build tools or accounts required.
>
> **Scope:** Supports direct F*ckingFast links found on `fitgirl-repacks.site`. This is not a universal download manager, and it does not resolve every intermediate redirect or bypass host verification. Use it only for content you're authorized to download.

## Interface and typography

QueuePilot v3.9.0 uses a minimalist, Poppins-first visual design: light surfaces, restrained indigo accents, quiet status colors, generous whitespace, clear file-selection controls and responsive layouts. No third-party UI packages are used.

**Poppins availability:** For Chrome extensions, remote font stylesheets are restricted and this package does **not** distribute font files. QueuePilot uses the CSS stack `Poppins, Segoe UI, system-ui, sans-serif`. Install Poppins on your computer if you want it to render exactly in that typeface; otherwise it uses a similar locally available font.

## Features

- **One-click scan:** Scan a supported game page and open the manager automatically.
- **File selection:** Click any file row or checkbox, select all, clear the selection, or search filenames. Selection stays usable even during active downloads (for the next batch).
- **Sequential downloads:** Start the next file when Chrome confirms the previous download completed.
- **Background-friendly operation:** Uses an inactive, reusable download-host tab. Browse other tabs while downloads run.
- **Queue controls:** Start / Resume, Pause, Load selection, and Skip stuck file.
- **Progress tracking:** Completed count, remaining count, file status and percent complete.
- **Session recovery:** Saves the queue in `chrome.storage.local` and uses download events plus periodic checks to reconcile progress.
- **Dependency-free:** Plain JavaScript, HTML and CSS; no npm or external UI libraries.

## Requirements

- Desktop Google Chrome or a Chromium-based browser supporting **Manifest V3** and the required extension APIs.
- A supported game page with direct F*ckingFast download links.
- A working network connection and permission to download the linked files.

## Install from the ZIP

1. Download the latest packaged ZIP and **extract** it to a permanent folder, e.g. `Documents/QueuePilot`.
2. In Chrome, visit `chrome://extensions`.
3. Enable **Developer mode** (top-right).
4. Select **Load unpacked**.
5. Choose the extracted folder that contains **`manifest.json`**.
6. Pin **QueuePilot** using the puzzle-piece icon in the Chrome toolbar.

No `npm install`, account, API key or build step is needed.

> Chrome cannot load an extension directly from a ZIP with **Load unpacked**. Extract the ZIP first.

## Install from GitHub

```bash
git clone https://github.com/YOUR-USERNAME/queuepilot.git
```

Replace `YOUR-USERNAME` with the actual GitHub username after publishing the repository. Then visit `chrome://extensions` and load the cloned folder with **Load unpacked**.

## How to use

1. **Open a supported game page** in a Chrome tab. Direct F*ckingFast links must be present in the page for scanning to detect them.
2. **Click QueuePilot → Scan & open dashboard.** The extension scans the current page and opens the download dashboard.
3. **Select the files.** Click a checkbox or anywhere in its file row. All detected files start selected; deselect any that you do not need. Search filenames to find an individual part. File names are sorted naturally (`part1`, `part2`, `part10`).
4. **Click Start downloads.** Your current selection is loaded automatically. You can optionally click **Load selection** before starting.
5. **Continue browsing** in other Chrome tabs. A reusable, *inactive* file-host tab handles the host's normal download interaction.
6. **Monitor progress.** When Chrome reports the current download as complete, QueuePilot starts the next file. The dashboard can be closed and reopened, but **keep Chrome open**.

### Changing checkboxes during an active download

You can **check or uncheck files while the current batch downloads**, including Select all visible and Clear selection. Those edits prepare the **next batch**; they do **not** change, cancel or reorder the active batch. To apply your updated selection, wait for the current batch to finish, then click **Start downloads** to load and begin a new batch. Alternatively, pause a not-yet-started queue and use **Load selection** when no Chrome download is active.

### Queue controls

| Control | What it does |
| --- | --- |
| **Scan game page** | Finds direct supported links in the most recently used supported game tab. Pausing is required before rescanning an active queue. |
| **Select all visible** | Selects files matching the current search filter. |
| **Clear selection** | Deselects files from a future queue. |
| **Load selection** | Saves selected files as a new queue (optional before Start). |
| **Start downloads / Resume downloads** | Starts the queue or continues a paused queue. |
| **Pause queue** | Stops *starting new files*. An in-progress Chrome download is not cancelled. |
| **Skip stuck file** | Advances past a file **only when Chrome is not actively downloading it**. |

### Important workflow details

- **Do not close the reusable F*ckingFast tab** while the extension is waiting for a download to begin.
- Background tabs may be throttled by Chrome, and some hosts require a manual click or verification challenge.
- The extension **does not bypass captchas, ads or verification**.
- Browser restarts, cancelled downloads, server changes and permission prompts may require manual attention.
- The dashboard counts *files completed*; the progress percentage does not represent bytes downloaded.
- The scanned link list is not a guarantee that all archive parts are available or correctly named.

## Troubleshooting

If **file checkboxes appear unresponsive**, first ensure v3.9.0 is loaded in `chrome://extensions`, then click Reload and reopen the dashboard. The current running queue will not change when you tick a checkbox; the selection counter should change immediately.


| Symptom | What to check |
| --- | --- |
| **Scan finds 0 files** | Confirm the page contains direct `https://fuckingfast.co/...` links rather than an intermediary link. Refresh the game page and scan again. |
| **Start button is disabled** | Select at least one file. If a queue is running, Start is intentionally disabled; checkbox changes are staged for a new batch. When the current queue completes, click Start to load the new selection. |
| **Waiting for Chrome download event** | Check `chrome://downloads`. The host may require another click, block background interaction, or be waiting for verification. |
| **Queue stops after one file** | Verify that Chrome marked the prior download **Complete**. Reopen the dashboard, then check the status message. |
| **Downloads fail or pause** | Check Chrome's downloads page, disk space, network connection, and host page. |
| **Extension does not respond** | Go to `chrome://extensions`, click **Service worker → Inspect**, and look at the Console for errors. |
| **Changes not visible** | On `chrome://extensions`, click **Reload** on QueuePilot, then refresh the game page and dashboard. |
| **Host requests verification** | Complete the host's normal user verification yourself; QueuePilot does not circumvent it. |

### Debug details to include when reporting a problem

Include the browser version, extension version, what you clicked, the dashboard status text, and whether a corresponding item appears in `chrome://downloads`. Avoid sharing personally sensitive URLs or browser data in public bug reports.

## Permissions and privacy

| Permission | Why QueuePilot needs it |
| --- | --- |
| `tabs` | Find supported pages and reuse a single download-host tab. |
| `scripting` and `activeTab` | Inspect hyperlinks on the supported page you initiate scanning from. |
| `downloads` | Track Chrome download start, completion and interruption. |
| `storage` | Persist selected links and the queue locally. |
| `alarms` | Periodically reconcile queue status when background workers restart. |
| Host access: `fitgirl-repacks.site` | Scan links from supported game pages. |
| Host access: `fuckingfast.co` | Automate the host's normal Download-button interaction. |

The source contains **no analytics or telemetry service**. Link/queue details are held in Chrome extension local storage. No account or cloud database is required. Review the source and permissions before installing any unpacked extension.

## Project structure

```text
queuepilot/
├── manifest.json      # Chrome Manifest V3 configuration
├── background.js       # Persistent queue, Chrome download lifecycle, reconciliation
├── host.js             # Content script for the file-host download button
├── manager.html        # Main dashboard
├── manager.js          # Dashboard interactions and queue UI
├── popup.html          # Toolbar popup
├── popup.js            # Scan-and-open action
├── styles.css          # Shared UI theme and responsive design
├── icons/              # Extension icon assets
├── docs/               # Screenshot / documentation assets
├── README.md
├── CONTRIBUTING.md
├── LICENSE
└── .gitignore
```

## Development

QueuePilot uses no build pipeline. To work locally:

1. Clone or extract this project.
2. Open the folder in your editor.
3. Edit the HTML, CSS or JavaScript.
4. Go to `chrome://extensions` and **Reload** the extension.
5. Refresh the supported page and the dashboard to test changes.

Sanity-check JavaScript with Node.js (optional):

```bash
node --check background.js
node --check manager.js
node --check popup.js
node --check host.js
```

### Notes for contributors

The queue state is stored under the key `queueV3` for compatibility with the v3.7 working release. Keep that schema intact when making UI-only changes. Core queue advancement is handled by Chrome's `downloads.onChanged` and the reconciliation alarm; avoid making the dashboard responsible for completing a download.

## Publish as a new GitHub repository

1. Create an **empty GitHub repository** named `queuepilot` (do not auto-add a README or license).
2. Open a terminal in this project folder.
3. Run:

```bash
git init
git add .
git commit -m "Initial release: QueuePilot v3.8"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/queuepilot.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub handle. The GitHub repository is **not** created or published merely by downloading this folder.

## Responsible use and limitations

QueuePilot is a general link-and-download queue utility configured for two specific websites. It does not provide or host game files, guarantee any website's availability, or grant rights to download protected content. Respect applicable laws and site terms. You are responsible for the links you select, the files you download and how you use them.

## License

MIT — see [LICENSE](LICENSE).
