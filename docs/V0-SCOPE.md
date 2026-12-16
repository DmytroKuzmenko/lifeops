# v0 Scope — Local-only PWA

v0 is the first usable slice of the [MVP](MVP.md). It answers one question: **is LifeOps fast enough to use every day for starting, stopping and checking off activities?**

Decisions: D-014 – D-025, D-031 – D-033 in [DECISIONS.md](DECISIONS.md). Data model: [DOMAIN-MODEL.md](DOMAIN-MODEL.md).

## In scope

| # | Feature | Summary |
|---|---|---|
| F1 | Task catalog | Create, edit, archive and delete tasks. Fields: title, aliases, default mode, default duration, favorite. |
| F2 | Home screen | Favorites and Recent/frequent tiles, one-tap launch, search entry point. |
| F3 | Search | Fuzzy, typo-tolerant search over titles and aliases, ranked by relevance, frequency and recency. |
| F4 | Check-off | Complete a task in one tap, with undo. |
| F5 | Timer | Start, pause, resume, stop and discard. Single open execution. Persistent timer bar. |
| F6 | Manual entry and editing | Add a past execution and edit segments. |
| F7 | History | Day-by-day feed of executions with time-source badges and day totals by source. |
| F8 | Settings and data | Language (EN/DE), JSON export/import, load or reset demo data. |
| F9 | First run | Choice between starting empty and loading demo data. |
| F10 | PWA | Installable, works offline, update prompt, persistent storage request. |

## Out of scope for v0

Projects, areas and time goals in the UI; recurrence and reminders; execution parameters; measurements; analytics beyond day totals; backend, accounts and sync; AI; notifications. The schema already contains the fields these need (DOMAIN-MODEL.md).

## Acceptance criteria

### F1 — Task catalog
- [x] A task can be created with only a title. The other fields default to: no aliases, mode `timer`, no default duration, not a favorite.
- [x] Title is required. Aliases are entered as chips.
- [x] A task with history can be archived but not deleted. A task without history can be deleted.
- [x] Archived tasks are listed in a separate "Archived" view and can be restored.

### F2 — Home screen
- [x] Opening the app shows Favorites and Recent/frequent tiles. The keyboard does not open automatically.
- [x] A favorite task starts or completes with **one tap** from the home screen.
- [x] A long press on a tile offers: start timer, check off, add manual entry, edit task.
- [x] Recent/frequent shows up to 8 tasks that are not favorites, ordered per the ranking rule in DOMAIN-MODEL.md.
- [x] With an empty catalog, the home screen shows a call to action to create a first task.

### F3 — Search
- [x] Search opens with one tap. Results appear from the 2nd typed character.
- [x] Typos are tolerated: e.g. `redaing` finds *Reading*, and an alias such as `film` finds *Watch a movie*.
- [x] Among equally relevant matches, more frequently and more recently used tasks rank higher (unit-tested).
- [x] A result can be launched with one tap (default mode) or long-pressed for alternatives.
- [x] If nothing matches, the user can create a task with the typed title in one tap.

### F4 — Check-off
- [x] Checking off creates a completed execution with no segments and `estimatedSeconds` copied from the task's default duration (or null).
- [x] A snackbar offers **Undo** for 5 seconds. Undo removes the execution.

### F5 — Timer
- [x] Start creates a running execution and shows the timer bar on every screen with elapsed time, pause/resume and stop.
- [x] Starting another task while an execution is open asks: "Stop *X* and start *Y*?". Confirming stops X and starts Y. Cancelling changes nothing.
- [x] Pause and resume create separate segments. Elapsed time excludes paused time.
- [x] A running timer survives an app reload, closing the tab and restarting the phone. Elapsed time is computed from stored timestamps.
- [x] An open execution can be discarded (with confirmation).

### F6 — Manual entry and editing
- [x] A past execution can be added with task, date, start time and end time. It is saved with one `manual` segment.
- [x] Segment start/end of any execution can be edited. Editing a `timer` segment changes its source to `manual`.
- [x] Invalid input (end ≤ start, end in the future, overlap with another segment of the same execution) is rejected with a clear message.
- [x] Overlap with another execution shows a warning but can be saved.
- [x] An execution can be deleted with confirmation.

### F7 — History
- [x] History is grouped by local day, newest first, and loads more days on scroll.
- [x] Each entry shows task, time range (or "checked off at HH:mm"), duration and a source badge: Timer / Manual / Estimated.
- [x] Each day shows its total split by source, e.g. `3h 10m timer · 40m manual · 30m estimated`. Overlaps are not double-counted.
- [x] Segments that cross midnight are attributed to each day correctly (unit-tested).

### F8 — Settings and data
- [x] Language switches between English and German instantly, and the choice persists. All UI strings exist in both languages.
- [x] Export downloads/shares a JSON file in the format from DOMAIN-MODEL.md.
- [x] Import validates the file, then asks to replace or merge. A round trip of export → reset → import restores identical data (e2e test).
- [x] Demo data can be loaded or removed from settings.

### F9 — First run
- [x] On first launch the user chooses **Start empty** or **Load demo data**.
- [x] Demo data contains about 15 tasks and two weeks of plausible history covering all sources, with dates generated relative to today.

### F10 — PWA
- [ ] The app is installable on Android Chrome and launches standalone. *(Manifest, icons and service worker verified by the `pwa` e2e project; confirm installation on the phone.)*
- [x] After the first load, every v0 feature works offline.
- [x] A new deployment is detected on the next launch and the user is offered a reload. Data is preserved.
- [x] `navigator.storage.persist()` is requested and the result is visible in settings.

### Non-functional
- [ ] Cold start to interactive home screen under 1.5 s from cache on a mid-range Android phone (reference: OnePlus Nord 2). *(Emulated: ~0.35 s at 4× and ~0.5 s at 6× CPU throttling, `scripts/measure-startup.mjs`; confirm on the phone.)*
- [x] Usable one-handed: primary actions are in the lower part of the screen, touch targets ≥ 44 px.
- [x] Accessible labels on icon-only buttons. Contrast meets WCAG AA in light and dark themes. *(axe-core e2e audit of every screen in both themes, plus a 44 px target check.)*

## Definition of done

- All acceptance criteria above are checked.
- CI is green: lint, unit tests (domain coverage ≥ 90%), e2e on a mobile viewport.
- Deployed to `lifeops.kuzmenko.dev` through the pipeline in D-031.
- README describes the project, the stack, how to run it locally, and links the demo.

## Implementation order

Each step ends in a working, deployed state.

1. **Scaffold.** pnpm workspace, `apps/web` (Angular + Ionic, standalone components, signals), ESLint/Prettier, Vitest, Playwright, Transloco (EN/DE), PWA service worker. A GitHub Actions pipeline deploying an empty shell to Cloudflare Pages.
2. **Domain core (test-first).** Pure TypeScript: entities, execution state machine, segment rules, time accounting and day attribution, search ranking. No UI.
3. **Persistence.** Dexie schema, repositories, UUIDv7 ids, `storage.persist()`, export/import with round-trip tests.
4. **Task catalog (F1).**
5. **Timer and check-off (F4, F5)** with the global timer bar.
6. **Home and search (F2, F3).**
7. **History and manual entry (F6, F7).**
8. **Settings, first run, demo data (F8, F9).**
9. **PWA polish and non-functional checks (F10).** Install, offline, update flow, performance pass on the phone. Ionic 9's single entry point combined with esbuild's reachability-based chunking pulled lazy-page components into the initial bundle (1.32 MB raw by step 7); importing from per-component entry points (`@ionic/angular/ion-button`, …, enforced by ESLint) brought it to ~0.93 MB raw / ~215 KB gzip. Still measure the real cold start on the phone.
10. **Release.** Custom domain, README, then a week of daily use on the owner's phone before planning v1.
