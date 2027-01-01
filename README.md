# Personal Homepage (swc-homepage)

> **🎉 New Year's Holiday Special · 3 Days of Free Pro**
> From **January 1 – January 3, 2027**, the **Pro license (regularly CNY 5) is free for 3 days**! Unlock all 6 Pro cards and dedicated detail pages (Subscriptions, My Gear / Assets, Movies & TV, Reader, Lumen Gallery, and Project Nodes). Contact WeChat `tiyu454` to claim your free offline activation code.

A card-based personal homepage for SiYuan Notes, built in the same dashboard style as Project Hub: a top segmented navigation (Overview / Favorites / Quick Notes / Today's Todos / Web Bookmarks / Movies & TV (Pro) / Subscriptions (Pro) / Assets (Pro) / Settings), a two-column masonry stage and right info rail, borderless soft-shadow cards and pill buttons. Ships 16 skins (including a Monochrome skin matching Project Hub), a follow-SiYuan theme, deep-night mode, and independent card layouts for SiYuan's side dock.

## Features

### Overview & navigation

- **Today overview**: greeting (can be hidden in Settings, leaving the companion), date, total notes and words written today, with a live time pill.
- **Top segmented navigation**: switch between Overview, Favorites, Quick Notes, Today's Todos, Web Bookmarks, Movies & TV (Pro), Subscriptions (Pro), Assets (Pro), and Settings; under Settings → Top Navigation you can hide or show pages and reorder them by dragging or using the small arrows (Overview stays first and Settings stays last; one-click reset to defaults). Keyboard shortcuts follow the current visible order. The search box does full-text search; the visual **Page Layout** editor and appearance buttons sit on the right.
- **Visual page layout editor**: click the Page Layout button on the top-right bar to open a named-card layout modal for drag-and-drop column arrangement, toggling wide cards, showing/hiding cards, or resetting to defaults.
- **Quick capture**: `Cmd/Ctrl + Shift + N` opens a capture dialog for a quick note or a today todo, saved with `Cmd/Ctrl + Enter`.
- **Desktop widgets**: ambience (Theme glow / Solid / Aurora / Stars / Paper) and a companion (cat / dog / owl / tree / weather pet / none). The **weather pet** shares live data with the right-rail weather card: a rotating sun on clear days, a moon with twinkling stars at night, drifting clouds, falling rain, snowflakes and flashing lightning for thunderstorms, switching automatically whenever the weather refreshes.

### Homepage cards

- **Favorite documents**: pin documents to the homepage in custom groups (create / rename / delete / reorder); drag and drop to move between groups or reorder. Search by title or body when adding; pinned entries are marked. The card header has segmented group pills (about two visible at a time), and the card body shows only the active group; stale entries get a reminder.
- **Quick templates**: one-click document creation in a chosen notebook from SiYuan templates or custom Markdown, with date/time placeholders (`{YYYY-MM-DD}`, `{MM月DD日}`, `{HH:mm}`) and custom icons.
- **Recent documents**: reads SiYuan's recent list (deduplicated, deleted docs skipped) with paths, one click to pin.
- **Quick notes**: quick notes saved with Enter or `Cmd/Ctrl + Enter`; choose local-only storage or append each entry as a list item to a chosen document. The dedicated Quick Notes page adds All / Pinned filters, keyword search, a 2000-character counter, inline editing, copy, send-to-todo, and pinning.
- **Today's todos**: write down what to do today, check to complete, move unfinished items to tomorrow, with a live completion bar. The dedicated Today's Todos page adds a percentage progress ring, Today / Tomorrow / All / Completed filters, search, Important-only filter, inline editing, rescheduling, and one-click clear completed.
- **Frequently used notebooks**: the notebooks written most in the last 30 days, with their recent documents.
- **Web bookmarks**: keep frequently used websites on the homepage and open them in a SiYuan tab with one click, using the website favicon as the tab icon (with back / forward / reload and open-in-browser controls); the dedicated Web Bookmarks page adds search, sorting, groups, pinning, and visit counts.
- **Habit tracker**: daily micro-habit tracking with 8 built-in presets (reading, exercise, sleep, hydration, language, meditation, writing, daily review), customizable names and monochrome icons, a Mon–Sun 7-day dot matrix for one-click check-ins or retroactive toggles, and automatic streak counting.
- **Two-column masonry & card management**: two-column masonry layout with explicit column persistence, clean gap-snapping drop indicators, and automatic edge scrolling during long drags. Drag card handles to reorder, right-click to toggle Full width or Hide, or use the top-bar Page Layout modal. Settings → Cards separates Regular and Pro cards cleanly.

### Right rail

- **Weather**: current temperature, condition, feels-like, humidity and wind, plus a 3-day forecast via Open-Meteo (30-minute cache, configurable city in Settings → Weather with OpenStreetMap fallback for counties).
- **Calendar**: monthly calendar with per-day creation dots, a day list popup and one-click diary creation with a configurable path template.
- **Countdowns**: track countdowns and count-ups to key milestones with a pinned hero card, progress bar, and yearly/monthly recurrence.
- **Today's stats**: notes count, words written today and active time today via SQL.
- **Writing heatmap**: a 12-week daily writing heatmap; click a cell to see that day's docs or create a diary.
- **Focus timer**: stopwatch or 25-minute pomodoro, automatically accumulating today's focus time.
- Right-rail cards also support drag ordering and right-click Hide; re-enable them in Settings → Cards or Page Layout.

---

## Pro Cards

The following **6 Pro cards** (plus the dedicated Subscriptions, Assets, and Movies & TV detail pages) unlock with an offline Pro activation code (**free during the 3-day New Year's holiday, Jan 1 – Jan 3, 2027**):

### 1. Subscriptions (Pro)

![Subscriptions Pro Card](./assets/pro-subscriptions.png)

- **Monthly billing calendar**: displays each recurring service icon right on its billing day with paid/unpaid badges; click a calendar icon to toggle paid status for that month.
- **24 built-in service icons**: includes major global and Chinese services (Notion, Spotify, Netflix, Dropbox, ChatGPT, iCloud, Figma, GitHub, Apple Music, YouTube, Bilibili, NetEase Cloud Music, QQ Music, iQIYI, Tencent Video, Baidu Netdisk, Aliyun Drive, JD PLUS, WPS, Dedao, 88VIP, WeRead, and more).
- **CNY default & multi-currency**: defaults to CNY (`¥`) with support for USD (`$`) and EUR (`€`), plus monthly, yearly and weekly billing cycles.
- **Upcoming list & dedicated detail page**: sort upcoming charges by date, name or amount; the top-nav Subscriptions detail page provides a clean borderless 4-metric overview (Remaining Due / Paid / Monthly Total / Estimated Annual) with status filters and full management.

### 2. My Gear / Assets (Pro)

- **Full equipment inventory**: 23 built-in categories with monochrome icons (phone, laptop, desktop, monitor, tablet, watch, audio, speaker, mic, camera, projector, keyboard, mouse, NAS, SSD, router, charger, console, chair, appliance, car, travel, other), recording purchase price, date, and notes.
- **Daily depreciation & service days**: automatically calculates active service days and daily cost; supports Active / Sold / Retired statuses, deducting resale value for sold items to show true net daily cost.
- **Warranty expiration alerts**: calculates warranty end dates from warranty months and highlights upcoming expirations.
- **Dedicated Assets detail page**: full inventory list, total value and daily depreciation summary, status filters, and quick management from the top navigation bar.

### 3. Movies & TV (Pro)

- **Poster wall & Douban import**: poster wall for films and TV series supporting **Douban title search and URL import**, with automatic local poster caching, Douban ratings, and **highest-upvoted Douban short comments**.
- **Progress & personal ratings**: filter by Watching / Want / Watched and Movie / Series, record personal 5-star ratings, increment episode progress with `+1`, write short reviews, and link SiYuan review notes.
- **Dedicated Movies & TV detail page**: accessible from the top navigation bar for full-library browsing, filtering, and management.

### 4. Reader / Shufang (Pro)

![Reader Pro Card](./assets/pro-reader.png)

- **Books / Ideas pill switch**: compact segmented pill switch in the top-right corner to toggle between **Books** and **Ideas** (updates locally without resetting other cards).
- **Books view (arched cover gallery)**: reads the Reader (`swc-reader`) shelf and today's reading minutes (read-only), laying covers out as an endless arched carousel that pauses on hover and opens the book directly on click.
- **Ideas view (deep-link & highlight)**: syncs reading notes from Reader's `marks.json` with highlight color bars, quoted passages, book titles and timestamps; clicking any idea opens Reader's **Reading Notes** view, scrolls directly to that entry, and flashes a soft highlight animation.
- Requires the Reader plugin; hidden automatically when disabled.

### 5. Lumen Gallery (Pro)

![Lumen Gallery Pro Card](./assets/pro-gallery.png)

- **5 display styles**: links the Lumen Gallery (`swc-gallery`) plugin with recent photos (favorites show a heart badge) across Collage, Grid, Magazine, Strip and Spotlight styles, switchable from the card header, context menu, or Settings.
- **Album filter & inline lightbox**: filter by album via the header pill; click any photo to view it large inside the homepage with `←` `→` navigation within the current album.
- Requires the Lumen Gallery plugin; hidden automatically when disabled.

### 6. Project Nodes (Pro)

![Project Nodes Pro Card](./assets/pro-project.png)

- **Overdue & 7-day milestones**: sits in the right rail and surfaces overdue and due-within-7-days work package nodes from Project Hub (`swc-project`) with overdue / 7-day count pills.
- **One-click completion sync**: check off nodes right from the homepage (written back to Project Hub), click a row to open the work package, and see the countdown to the next milestone at the bottom.
- Requires the Project Hub plugin; hidden automatically when disabled.

---

### Search & settings

- **Full-text search**: `Cmd/Ctrl + K` focuses the search box with highlighted results.
- **Appearance**: 16 built-in skins plus custom skins (color picker, rename, delete; the first 7 base skins are protected), including a Monochrome skin shared with Project Hub; Light / Dark / Follow SiYuan. Panels, modals and custom dropdowns follow the theme.
- **Weather**: choose the city shown on the right-rail weather card (Chinese city or county name, e.g. 成都, 都江堰, 拉萨); saving refreshes the card immediately.
- **Reading & notes**: recent document count, quick-note count, week start, diary notebook and path template, quick-note destination and append target.
- **Pro license**: Subscriptions (card + detail page), My Gear / Assets (card + detail page), Movies & TV (card + detail page), Reader, Lumen Gallery and Project Nodes are Pro features. Codes are verified offline with Ed25519, need no network, are not tied to a device, and stay only in local config. Regular price is CNY 5; **free for 3 days during New Year's (Jan 1 – Jan 3, 2027)** — contact WeChat `tiyu454`.
- **Startup & data**: open the homepage on launch; auto-open the homepage when all tabs are closed (skipped if the last closed tab was the homepage); active-time stats and clear history.
- **Shortcuts**: Settings lists all keyboard and mouse gestures.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + K` | Focus full-text search |
| `Cmd/Ctrl + Shift + N` | Quick capture (note / todo) |
| `Cmd/Ctrl + 1 … 9` | Switch pages in current top-bar order (numbers shift when pages are hidden) |
| `Cmd/Ctrl + Enter` | Save a quick note or capture |
| `←` `→` | Navigate gallery photos (within current album) |
| `Esc` | Close modal / dropdown / context menu |

## Install

Copy this folder to `<workspace>/data/plugins/swc-homepage/`, enable it, then click the top-bar home icon or run "打开个人主页" from the command palette.

## Data

Stored in `data/storage/petal/swc-homepage/`: `config.json`, `quick.json`, `templates.json`, `notes.json`, `bookmarks.json`, `todos.json`, `movies.json` (posters cached in `data/public/swc-homepage/posters/`), `subscriptions.json`, `assets.json`, `habits.json`, `countdowns.json`, `focus.json`, `usage.json`, `weather.json`.

## Compatibility

SiYuan 3.0.0+, desktop and browser-desktop.
