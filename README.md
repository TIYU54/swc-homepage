# Personal Homepage (swc-homepage)

A card-based personal homepage for SiYuan Notes, built in the same dashboard style as Project Hub: a top segmented navigation (Overview / Favorites / Quick Notes / Today's Todos / Web Bookmarks / Subscriptions / Settings), a soft lavender-gray two-column masonry stage and right info rail, borderless soft-shadow cards and pill buttons. Ships 16 skins (including a Monochrome skin matching Project Hub), a follow-SiYuan theme and deep-night mode.

## Features

### Overview & navigation

- **Today overview**: greeting (can be hidden in Settings, leaving the companion), date, total notes and words written today, with a live time pill.
- **Top segmented navigation**: switch between Overview, Favorites, Quick Notes, Today's Todos, Web Bookmarks, Subscriptions (Pro) and Settings; under Settings → Top Navigation you can hide or show pages and reorder them by dragging or using the small arrows (Overview stays first and Settings stays last; one-click reset to defaults). Keyboard shortcuts follow the current visible order. The search box does full-text search; refresh and appearance buttons sit on the right.
- **Quick capture**: `Cmd/Ctrl + Shift + N` opens a capture dialog for a quick note or a today todo, saved with `Cmd/Ctrl + Enter`.
- **Desktop widgets**: ambience (Theme glow / Solid / Aurora / Stars / Paper) and a companion (cat / dog / owl / tree / weather pet / none). The **weather pet** shares live data with the right-rail weather card: a rotating sun on clear days, a moon with twinkling stars at night, drifting clouds, falling rain, snowflakes and flashing lightning for thunderstorms, switching automatically whenever the weather refreshes.

### Homepage cards

- **Favorite documents**: pin documents to the homepage in custom groups (create / rename / delete / reorder); drag and drop to move between groups or reorder. Search by title or body when adding; pinned entries are marked. The card header has segmented group pills (about two visible at a time), and the card body shows only the active group; stale entries get a reminder.
- **Recent documents**: reads SiYuan's recent list (deduplicated, deleted docs skipped) with paths, one click to pin.
- **Quick notes**: quick notes saved with `Cmd/Ctrl + Enter`; choose local-only storage or append each entry as a list item to a chosen document. The dedicated Quick Notes page adds All / Pinned filters, keyword search and a 2000-character counter; each note can be pinned, edited inline (`Cmd/Ctrl + Enter` to save, Esc to cancel), copied, sent to Today's Todos, or deleted; pinned notes are sorted first and mirrored on the overview card.
- **Today's todos**: write down what to do today, check to complete, move unfinished items to tomorrow, with a live completion bar. The dedicated Today's Todos page puts a compact percentage progress ring at the left of the add bar (hover for completed / important / overdue / tomorrow counts and a tip), with Today / Tomorrow / All / Completed filters, todo search, an Important-only filter, Enter or button add for today or tomorrow, inline editing (Enter to save, Esc to cancel), star-important items (sorted first and mirrored on the overview card), rescheduling (Today / Tomorrow / day after / next week or any date), move back to today, single-item delete, and confirmed one-click clearing of all completed items.
- **Frequently used notebooks**: the notebooks written most in the last 30 days, with their recent documents.
- **Web bookmarks**: keep frequently used websites on the homepage and open them in a SiYuan tab with one click, using the website favicon as the tab icon (the tab toolbar has back / forward / reload, and the page can be sent to your default browser at any time); a dedicated Web Bookmarks page in the top navigation offers search, sorting (default / last visited / most visited / name A–Z / recently added), group filters, group management, pinning and visit counts; favicons load automatically (falling back to the first letter), and bookmarks can be added, edited, deleted or given a custom icon.
- **Two-column masonry & card management**: the main grid uses a two-column masonry layout so cards automatically tuck under shorter cards while preserving drag order and wide cards. Drag the grip at the top-left of a card to reorder; right-click the grip to toggle Full width or Hide; a "Regular / Pro" switch at the top of Settings → Cards cleanly separates free cards from Pro features.

### Right rail

- **Weather**: current temperature, condition, feels-like, humidity and wind, plus a 3-day forecast; refresh from the header button, with a 30-minute cache. Uses Open-Meteo (no API key needed, requires network); city is configurable in Settings → Weather (default 成都; county names fall back to OpenStreetMap). The card hides cleanly with a retry action when offline and keeps the last cached reading.
- **Calendar**: monthly calendar with per-day creation dots, a day list popup and one-click diary creation with a configurable path template (e.g. `/日记/{yyyy}/{yyyy-MM-dd}`).
- **Today's stats**: notes count, words written today and active time today via SQL.
- **Writing heatmap**: a 12-week daily writing heatmap; click a cell to see that day's docs or create a diary.
- **Focus timer**: stopwatch or 25-minute pomodoro, automatically accumulating today's focus time.
- Right-rail cards also support drag ordering and right-click Hide; re-enable them in Settings → Cards.

---

## Pro Cards

The following 4 Pro cards (and the dedicated Subscriptions detail page) unlock with an offline Pro activation code:

### 1. Subscriptions (Pro)

![Subscriptions Pro Card](./assets/pro-subscriptions.png)

- **Monthly billing calendar**: displays each recurring service icon right on its billing day with paid/unpaid badges; click a calendar icon to toggle paid status for that month.
- **24 built-in service icons**: includes major global and Chinese services (Notion, Spotify, Netflix, Dropbox, ChatGPT, iCloud, Figma, GitHub, Apple Music, YouTube, Bilibili, NetEase Cloud Music, QQ Music, iQIYI, Tencent Video, Baidu Netdisk, Aliyun Drive, JD PLUS, WPS, Dedao, 88VIP, WeRead, and more).
- **CNY default & multi-currency**: defaults to CNY (`¥`) with support for USD (`$`) and EUR (`€`), plus monthly, yearly, quarterly and weekly billing cycles.
- **Upcoming list & dedicated detail page**: sort upcoming charges by date, name or amount; the top-nav Subscriptions detail page provides a clean borderless 4-metric overview (Remaining Due / Paid / Monthly Total / Estimated Annual) with status filters and full management.

### 2. Reader / Shufang (Pro)

![Reader Pro Card](./assets/pro-reader.png)

- **Books / Ideas pill switch**: uses the same compact segmented pill switch as Favorite Documents in the top-right corner to toggle between **Books** and **Ideas**.
- **Books view (arched cover gallery)**: reads the Reader (`swc-reader`) shelf and today's reading minutes (read-only), laying covers out as an endless arched carousel that pauses on hover and opens the book directly on click.
- **Ideas view (deep-link & highlight)**: syncs reading notes from Reader's `marks.json` with highlight color bars, quoted passages, book titles and timestamps; clicking any idea opens Reader's **Reading Notes** view, scrolls directly to that entry, and flashes a soft highlight animation.
- Requires the Reader plugin; hidden automatically when disabled.

### 3. Lumen Gallery (Pro)

![Lumen Gallery Pro Card](./assets/pro-gallery.png)

- **5 display styles**: links the Lumen Gallery (`swc-gallery`) plugin with recent photos (favorites show a heart badge) across Collage, Grid, Magazine, Strip and Spotlight styles, switchable from the card header, context menu, or Settings.
- **Album filter & inline lightbox**: filter by album via the header pill; click any photo to view it large inside the homepage with `←` `→` navigation within the current album.
- Requires the Lumen Gallery plugin; hidden automatically when disabled.

### 4. Project Nodes (Pro)

![Project Nodes Pro Card](./assets/pro-project.png)

- **Overdue & 7-day milestones**: sits in the right rail and surfaces overdue and due-within-7-days work package nodes from Project Hub (`swc-project`) with overdue / 7-day count pills.
- **One-click completion sync**: check off nodes right from the homepage (written back to Project Hub), click a row to open the work package, and see the countdown to the next milestone at the bottom.
- Requires the Project Hub plugin; hidden automatically when disabled.

---

### Search & settings

- **Full-text search**: `Cmd/Ctrl + K` focuses the search box with highlighted results.
- **Appearance**: 16 built-in skins plus custom skins (color picker, rename, delete; the first 7 base skins are protected), including a Monochrome skin shared with Project Hub — pure black-and-white in light mode, and near-black with a white accent and inverted button text in dark mode; Light / Dark / Follow SiYuan (reads SiYuan's current light or dark theme; currently tuned for the 写味 theme). Panels, modals and custom dropdowns follow the theme.
- **Weather**: choose the city shown on the right-rail weather card (Chinese city or county name, e.g. 成都, 都江堰, 拉萨); saving refreshes the card immediately.
- **Reading & notes**: recent document count, quick-note count, week start, diary notebook and path template, quick-note destination and append target.
- **Pro license**: Subscriptions (card + top-nav detail page), Reader, Lumen Gallery and Project Nodes are Pro features. Until activated, their switches show a `PRO` badge and stay locked; click a switch or Settings → Pro license → Enter activation code to paste a code. Codes are verified offline with Ed25519, need no network, are not tied to a device, stay only in local config and can be replaced or removed at any time. Without a valid license (or after removing it) Pro cards stay hidden, and "Show all" cannot bypass the lock. Pro features cost CNY 5; contact VX: tiyu454 if you need them.
- **Startup & data**: open the homepage on launch; auto-open the homepage when all tabs are closed (skipped if the last closed tab was the homepage); active-time stats and clear history.
- **Shortcuts**: Settings lists all keyboard and mouse gestures.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + K` | Focus full-text search |
| `Cmd/Ctrl + Shift + N` | Quick capture (note / todo) |
| `Cmd/Ctrl + 1 … 7` | Switch pages in current top-bar order (default: Overview / Favorites / Quick Notes / Today's Todos / Web Bookmarks / Subscriptions (Pro) / Settings; numbers shift when pages are hidden) |
| `Cmd/Ctrl + Enter` | Save a quick note or capture |
| `←` `→` | Navigate gallery photos (within current album) |
| `Esc` | Close modal / dropdown / context menu |

## Install

Copy this folder to `<workspace>/data/plugins/swc-homepage/`, enable it, then click the top-bar home icon or run "打开个人主页" from the command palette.

## Data

Stored in `data/storage/petal/swc-homepage/`: `config.json` (appearance, skins, card visibility/order/width, name, diary paths, weather city), `quick.json`, `notes.json`, `bookmarks.json`, `todos.json`, `subscriptions.json`, `focus.json`, `usage.json`, `weather.json` (last weather cache).

## Compatibility

SiYuan 3.0.0+, desktop and browser-desktop.
