# Personal Homepage (swc-homepage)

A card-based personal homepage for SiYuan Notes, built in the same dashboard style as Project Hub: a top segmented navigation (Overview / Favorites / Quick Notes / Settings), soft lavender-gray stage and right info rail, borderless soft-shadow cards and pill buttons. Ships 15 skins, a follow-SiYuan theme and deep-night mode.

## Features

### Overview & navigation

- **Today overview**: greeting (can be hidden in Settings, leaving the companion), date, total notes and words written today, with a live time pill.
- **Top segmented navigation**: switch between Overview, Favorites, Quick Notes and Settings; the search box does full-text search; refresh and appearance buttons sit on the right.
- **Quick capture**: `Cmd/Ctrl + Shift + N` opens a capture dialog for a quick note or a today todo, saved with `Cmd/Ctrl + Enter`.
- **Desktop widgets**: layout (Cozy / Compact / Minimal), ambience (Theme glow / Solid / Aurora / Stars / Paper) and a companion (cat / dog / owl / tree / none).

### Homepage cards

- **Favorite documents**: pin documents to the homepage in custom groups (create / rename / delete / reorder); drag and drop to move between groups or reorder. Search by title or body when adding; pinned entries are marked. The card header has segmented group pills (about two visible at a time), and the card body shows only the active group; stale entries get a reminder.
- **Recent documents**: reads SiYuan's recent list (deduplicated, deleted docs skipped) with paths, one click to pin.
- **Quick notes**: quick notes saved with `Cmd/Ctrl + Enter`; choose local-only storage or append each entry as a list item to a chosen document.
- **Today's todos**: write down what to do today, check to complete, move unfinished items to tomorrow, with a live completion bar.
- **Frequently used notebooks**: the notebooks written most in the last 30 days, with their recent documents.
- **Lumen Gallery (Pro)**: links the Lumen Gallery plugin with recent photos (favorites get a heart badge) in 5 display styles — Collage, Grid, Magazine, Strip and Spotlight. Cycle styles from the card, right-click the card, or use Settings → Cards → Gallery style. The album pill filters by album (falls back to all if the album is deleted); click a photo to view it large inside the homepage with `←` `→` navigation within the current album, or open the gallery. Requires the Lumen Gallery plugin; the card is hidden when the plugin is disabled and Settings explains why. This linked card also requires a Pro activation code before it can be shown or enabled.
- **Card management**: drag the grip at the top-left of a card to reorder; right-click the grip to toggle Full width or Hide; Settings → Cards also lets you show/hide, reorder or restore everything with Show all.

### Right rail

- **Calendar**: monthly calendar with per-day creation dots, a day list popup and one-click diary creation with a configurable path template (e.g. `/日记/{yyyy}/{yyyy-MM-dd}`).
- **Today's stats**: notes count, words written today and active time today via SQL.
- **Writing heatmap**: a 12-week daily writing heatmap; click a cell to see that day's docs or create a diary.
- **Project nodes (Pro)**: surfaces overdue and due-within-7-days nodes from Project Hub packages, lets you check them off (written back to Project Hub). Requires the Project Hub plugin; hidden when disabled with a note in Settings. This linked card also requires a Pro activation code before it can be shown or enabled.
- **Focus timer**: stopwatch or 25-minute pomodoro, automatically accumulating today's focus time.
- Right-rail cards also support drag ordering and right-click Hide; re-enable them in Settings → Cards.

### Search & settings

- **Full-text search**: `Cmd/Ctrl + K` focuses the search box with highlighted results.
- **Appearance**: 15 built-in skins plus custom skins (color picker, rename, delete; the first 6 base colors are protected); Light / Dark / Follow SiYuan (reads SiYuan's current light or dark theme; currently tuned for the 写味 theme). Panels, modals and custom dropdowns follow the theme.
- **Reading & notes**: recent document count, quick-note count, week start, diary notebook and path template, quick-note destination and append target.
- **Pro license**: the Lumen Gallery and Project nodes linked cards are Pro features. Until activated, both switches show a `PRO` badge and stay locked; click either switch or Settings → Pro license → Enter activation code to paste a code. Codes are verified offline with Ed25519, need no network, are not tied to a device, stay only in local config and can be replaced or removed at any time. Without a valid license (or after removing it) both linked cards stay hidden, and "Show all" cannot bypass the lock. Pro features cost CNY 5; contact VX: tiyu454 if you need them.
- **Startup & data**: open the homepage on launch; auto-open the homepage when all tabs are closed (skipped if the last closed tab was the homepage); active-time stats and clear history.
- **Shortcuts**: Settings lists all keyboard and mouse gestures.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + K` | Focus full-text search |
| `Cmd/Ctrl + Shift + N` | Quick capture (note / todo) |
| `Cmd/Ctrl + 1 / 2 / 3 / 4` | Switch Overview / Favorites / Quick Notes / Settings |
| `Cmd/Ctrl + Enter` | Save a quick note or capture |
| `←` `→` | Navigate gallery photos (within current album) |
| `Esc` | Close modal / dropdown / context menu |

## Install

Copy this folder to `<workspace>/data/plugins/swc-homepage/`, enable it, then click the top-bar home icon or run "打开个人主页" from the command palette.

## Data

Stored in `data/storage/petal/swc-homepage/`: `config.json` (appearance, skins, card visibility/order/width, name, diary paths), `quick.json`, `notes.json`, `todos.json`, `focus.json`, `usage.json`.

## Compatibility

SiYuan 3.0.0+, desktop and browser-desktop.