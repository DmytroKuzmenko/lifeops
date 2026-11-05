# LifeOps M0 — mobile UX prototype

> **Throwaway prototype.** It exists to answer UX questions (tap counts, layout, wording, mistakes) from
> [`docs/M0_PRODUCT_VALIDATION.md`](../../docs/M0_PRODUCT_VALIDATION.md) §5 and to exercise the proposed
> [`docs/M1_FUNCTIONAL_SPEC.md`](../../docs/M1_FUNCTIONAL_SPEC.md). Both documents are **proposals** (Draft PR #1) and nothing here
> changes an accepted decision (D-001 – D-012). It does **not** select a technology stack, has no backend, no database, no
> authentication and no framework, and is not evidence about durability, offline behaviour, export or import.
>
> **All data is synthetic.** Every seeded task is invented and labelled "Synthetic demo" (banner on Today and badge in details).
> No personal data is used. State lives in memory; reloading the page resets it.
>
> **Not device-tested.** This was built and checked only with a desktop headless Chromium at a 390 × 844 phone viewport.
> Nothing here has been tested on a physical Android or iOS device. Use the checklist at the end.

## Screenshots

Captured from headless Chromium at 390 × 844 (2× scale), in [`screenshots/`](screenshots/): Today, scrolled Today, complete + Undo,
search by alias, create-repeating sheet, snooze sheet, task details, Tasks catalog, History, date simulator after +5 days,
12 overdue collapsed, first-run empty state, all-done state, dark mode, developer tools, save-failure banner.

## Run it

No build step and no dependencies. The scripts are plain (non-module) files, so it works from `file://` too.

**On a computer (quickest):** open `prototype/m0-mobile-ux/index.html` in Chrome. For a phone-sized view press `F12`, then
toggle device mode (Ctrl+Shift+M) and pick a phone.

**On your Android phone (same Wi-Fi as your computer):**

```bash
cd prototype/m0-mobile-ux
python3 -m http.server 8080 --bind 0.0.0.0
```

Then open `http://<your-computer's-LAN-IP>:8080/` in Chrome on the phone (find the IP with `ipconfig` / `ifconfig`; allow the port
through the firewall if asked). Any other static server works the same way. Stop the server with Ctrl+C when done.

**Unit tests** (16 focused checks of the recurrence / placement / snooze / search rules, Node 18+):

```bash
node --test prototype/m0-mobile-ux/tests/domain.test.js
```

**URL hooks** (for demos): `?scenario=demo|empty|many-overdue|only-as-needed|nothing-due|all-done`, `&sim=3` (start 3 days in the
future), `&theme=dark|light`.

## Files

| File | Role |
|---|---|
| `index.html`, `styles.css` | Shell and styles (system font, light + dark, touch targets ≥ 48 px). |
| `domain.js` | Pure logic: dates, recurrence, Today placement, search ranking, drafts, mutations. Also loads in Node for the tests. |
| `data.js` | Synthetic seed data and scenarios, generated relative to the simulated "today". |
| `app-core.js` | Shared state, commit / Undo, snackbar, Back-button-aware navigation stack. |
| `app-views.js` | HTML renderers (Today, Tasks, History, details, search, settings, sheets). |
| `app.js` | Actions, event wiring, developer tools, start-up. |
| `tests/domain.test.js` | The focused tests. |

## Navigation

```
Bottom tabs:  Today · Tasks · History          Header ⋮ → Settings · Developer tools
Bottom dock (Today, Tasks):  [ 🔍 Search tasks ]  [ ＋ ]      History: [ ＋ ] adds a completion
Row:  [○ Complete]  [ name + status → opens Details ]  [⋮ menu]
Details (full screen, Back returns):  Complete · Snooze · Add completion · Edit · Archive · last 5 completions
```

The search pill and the "+" button sit at the bottom, within thumb reach, instead of in the header. The Android Back button closes the
top sheet or screen before it leaves the page.

## What is implemented

- **Today** with the six sections in spec order: Overdue · Today · Quick (favorites, then recents) · Anytime · Upcoming · Done today, plus a "Snoozed (n)" footer. A task appears once (precedence Overdue > Today > Done today > Anytime > Upcoming > Quick). Overdue and Anytime collapse after 5 rows ("Show all (n)"); Done today can be collapsed.
- **Status never relies on colour:** "Overdue 3 days", "1/2 today", "Due in 4 days", "Snoozed until Mon 9 Nov", "Done today", "×2 today".
- **Four task kinds** (synthetic examples of each): one-off (dated and undated), daily with target (incl. a "Pushups (3 sets)" quantity workaround), interval (days / weeks / months, measured from the last actual completion, month-end clamping) and as-needed.
- **Complete + Undo:** one tap on the leading control; an 8 s snackbar offers **Undo** (restores the exact previous state including snooze) and **Note**. A 600 ms debounce ignores repeat taps. A satisfied task shows a check and explains "open details to add another" instead of duplicating.
- **Task catalog:** Tasks tab with Open / Done / Snoozed / Archived filters; **Search** as a full-screen launcher (case- and diacritics-insensitive, alias matches labelled, ranked per spec SE-3; empty query shows Recents; "Create '…'" row prefills the name); **Favorites** and **Recents** feed Quick.
- **Create / edit** in one sheet: Name + Save is enough. When = Once (due none / today / tomorrow / pick) · Daily (times per day) · Repeats (every n days / weeks / months, first due) · As needed. Favorite switch and aliases (collapsed). Non-blocking duplicate-name warning, Save disabled for an empty name, draft kept if the sheet is dismissed, edit form shows the recomputed next due date.
- **Details + completion history:** status, next due, last 5 completions (tap to edit, trash to delete with Undo), "All history for this task".
- **Snooze** presets (Tomorrow, In 3 days, Next week, Pick date; "Skip today" for daily). It only hides; the due date never changes, and a still-overdue task returns with its true lateness. Completing "today" clears a snooze; Undo restores it. Unsnooze in details.
- **Corrections:** Add completion (Today / Yesterday chips, date picker, optional time and note; future dates rejected inline), edit a completion (date, time, note, task), delete / restore, **History** tab with day groups, task filter and "Show deleted".
- **Archive / restore** with Undo; archived tasks leave Today, Quick and Search but keep their history.
- **Empty and error states:** first run, nothing due, all done, only as-needed, many overdue, no search results, no history, empty filters, save-failure banner with Retry (UI unchanged, nothing lost silently; a sheet stays open with an inline error), illustrative startup-recovery screen.
- **Developer tools** (⋮ → Developer tools; clearly marked DEV ONLY):
  - **Date simulator:** ±days, "Roll over to next day (midnight)", jump to date, back to real. A yellow "SIMULATED DATE" bar shows while active. The app also re-evaluates "today" when it returns to the foreground and every 20 s (real midnight).
  - **Scenarios** that replace the in-memory data: demo, fresh install, many overdue, only as-needed, nothing due, all done.
  - **Failure simulation:** "Saves fail" and the startup recovery screen.
  - **Variants from M0 §5:** X-1 Complete control (leading control / row tap), X-2 completed rows (stay in place until re-entry / move at once), X-3 Quick placement (under Today / below Anytime), X-4 undo window (5 / 8 / 15 s). Defaults follow the M1 spec.
  - **Instrumentation:** tap counter chip and an event log (`time, screen, element, action, launch_path`, with launch_path = today / favorites / recents / search / catalog), copyable as JSON.
  - **Browser storage** toggle (off by default) to keep data across reloads during a trial. A convenience only, not a durability test.
- **Settings:** Upcoming horizon (0–30 days); a data **stub** (export downloads a prototype-format JSON; import is a dry run that never writes).
- **Accessibility groundwork:** semantic buttons with state in their labels ("Complete Vacuum living room, Overdue 2 days"), `aria-live` snackbar, focus moved into sheets and screens and restored on close, `inert` background while a layer is open, Escape closes, `prefers-reduced-motion`, `prefers-color-scheme` dark mode, rem-based text.

## Spec scenario cheat-sheet (M0 §7.1)

| Scenario | How to try it |
|---|---|
| S-1 / S-2 complete a due chore / a favorite | Tap the leading circle in Overdue / Today / Quick. |
| S-3 search and complete | Search pill → type `vac` → tap the circle. |
| S-4 search with no match, create | Search `xyz` → "Create 'xyz'". |
| S-5 undated one-off | ＋ → name → Save: it appears in **Anytime**, highlighted, snackbar "Added to Anytime · Show". |
| S-6 interval chore every 3 weeks | ＋ → name → Repeats → `3` → weeks → Save. |
| S-7 snooze to tomorrow | ⋮ on a row → Snooze… → Tomorrow (3 taps); details explain the due date is unchanged. |
| S-8 undo | Tap Undo in the snackbar. |
| S-9 "I did it yesterday" | ⋮ → Add completion… → Yesterday → Save (4 taps). |
| S-10 fix a wrong date | History (or details) → tap the completion → change the date → Save; the due date updates. |
| S-11 +5 days | Developer tools → "+5 days" → read the Overdue section. |
| S-12 rapid run | Use the tap counter and event log. |

## Assumptions made (prototype-level, reversible)

1. **Where things live:** Search and "+" are a bottom dock, not a header control (thumb reach). The developer menu is under ⋮, not a hidden gesture.
2. **Quick** = favorites, then recents, max 8, only for tasks not already placed above. It skips snoozed tasks and finished one-offs; a recent interval task that is not due soon appears there with "Due in N days".
3. **Done today** contains daily tasks at target and any one-off or interval task completed today. As-needed tasks stay in Quick with "×N today". It starts expanded.
4. **Overdue collapses after 5 rows** (the M0 doc says "more than 10 collapsed"); Anytime shows 5, as in the spec.
5. **Tasks filters:** Open = active, not snoozed, not a finished one-off; Done = finished one-offs; Snoozed = hidden by snooze; Archived.
6. **Search** also returns snoozed tasks (with their status) and never archived ones.
7. **"Add another"** (extra completion) exists for daily and interval tasks only, not for a finished one-off.
8. **Completion date** is the *simulated* date; the clock time is the real time of the tap.
9. **Edit** may change a task's kind; the old kind's fields are cleared and executions stay untouched. "First due" is hidden once an interval task has completions (it is ignored then).
10. **Swipe gestures** (an accelerator in the spec) are not implemented; the leading control, row tap and ⋮ menu cover every action.
11. The completion note is optional and offered from the snackbar and the edit sheet; completing never asks for one.
12. Time is counted as the local calendar date only; no time zones or DST (those are harness / M1 concerns).

## Decisions that still need product-owner approval

These are the proposal items from PR #1 as they behave here. Nothing is recorded as decided.

| Ref | Question this prototype lets you judge |
|---|---|
| AP-1 | Is **as-needed** a natural fourth kind? Is "×N today" in Quick enough, or do you want a counter / history peek? |
| AP-2 | Do "early *and* late completion both move the next due date" and "daily tasks leave no debt" feel right on screen? |
| AP-5 | Home layout: Quick placement (X-3), leading Complete control vs row tap (X-1), completed rows staying in place vs moving (X-2), Anytime cap of 5. |
| AP-4 | Is showing the *current* task name in History (no rename history) acceptable? |
| M0 §5 | Undo window 5 / 8 / 15 s (X-4). |
| Open | Is "daily target 3" an acceptable workaround for "45 pushups"? Is a daily digest needed? Is M1 Android-only? |
| New | Snooze wording ("Snooze hides this task"; "Skip today" for daily) and whether to rename it, since V-4 asks if users read "postpone" as *hide* or *change the due date*. |
| New | Should the satisfied-guard (a tap on a done row only shows a hint) be a hard rule, or should a second tap add another completion? |

## Known limitations

- **Not tested on a physical Android or iOS device.** Only desktop headless Chromium at a phone viewport.
- In-memory only; no persistence, no real export/import, no notifications, no accessibility audit with a screen reader (the markup is prepared for one).
- No swipe gestures, no bulk add, no typo-tolerant search (edit distance), no past-day views, no streaks, no multi-select.
- Day rollover is simulated or detected by a timer / foreground event; a long-running background tab may only update on return.
- The sheet / Back-button integration uses the browser history API; unusual sequences (very fast repeated Back) have not been stress-tested.
- Layout is tuned for ~360–430 px wide phones; on wide screens it is shown in a centered phone-sized column.
- The Android on-screen keyboard behaviour (sheet resizing) relies on the `interactive-widget=resizes-content` viewport hint and must be checked on the device.

## Manual test checklist — Android phone (Chrome)

Tick each item; write down anything that annoyed you. Use *Developer tools → Show tap counter* for the tap-count items.

**Setup**
- [ ] Open the page on the phone (see "Run it"); Today shows the demo catalog and the synthetic-data note.
- [ ] Portrait only first; then rotate once and check nothing breaks.
- [ ] Try both light and dark system themes.

**One-handed use**
- [ ] Reach the Search pill, "+", the tabs and a row's complete circle with your thumb, holding the phone in one hand.
- [ ] Every control is easy to hit without mis-taps (rows, ⋮, chips, snackbar buttons).
- [ ] Text is readable at arm's length; long task names wrap without breaking the layout.

**Core flows (count taps)**
- [ ] Complete a due chore: 1 tap (S-1). Undo it: 1 tap (S-8).
- [ ] Complete a favorite from Quick: 1 tap (S-2).
- [ ] Search `vac`, complete the result (S-3). Search something absent and create it (S-4).
- [ ] Create an undated one-off. It is easy to spot in Anytime (S-5); the snackbar "Show" scrolls to it.
- [ ] Create "every 3 weeks" (S-6), a daily task with target 3, and an as-needed task.
- [ ] Complete an as-needed task three times: "×3 today", never overdue.
- [ ] Complete a daily task with target 2 twice: "1/2" then Done today.

**Snooze and corrections**
- [ ] Snooze to tomorrow in 3 taps (S-7); it leaves Today and appears under "Snoozed (n)". Details say the due date is unchanged. Unsnooze works.
- [ ] Add a completion for yesterday (S-9). A future date is rejected with an inline message.
- [ ] Change a completion's date in History and watch the due date update (S-10). Delete one and Undo it. "Show deleted" and Restore work.

**Date simulator and edge cases**
- [ ] Developer tools → "+5 days": the Overdue count and the most overdue item are obvious (S-11). "Roll over to next day" shows the banner and resets daily progress to 0/N.
- [ ] Complete something while a *simulated* date is active; it is dated with the simulated day.
- [ ] Scenarios: Fresh install, Many overdue (collapsed with "Show all"), Only as-needed, Nothing due, All done all look sensible.
- [ ] "Saves fail": completing shows the banner and nothing changes; creating keeps the sheet open with an error; Retry works after turning it off.
- [ ] Archive a task: it leaves Today and Search; History keeps it; Restore brings it back.

**Android specifics**
- [ ] The Back button closes a sheet, then a screen, before leaving the page.
- [ ] Opening the New task sheet shows the keyboard without hiding the Save button; the draft survives dismissing the sheet.
- [ ] The native date and time pickers open and return values.
- [ ] Switch the app away and back: sections refresh, completed rows re-sort.
- [ ] Set the system font size to the largest: text still fits and controls remain usable.
- [ ] (Optional) TalkBack: rows announce name and state; snackbar text is announced; sheets take focus.

**Variants** (Developer tools → UX variants): try X-1 B (row tap completes; do you complete wrong rows?), X-2 B (rows move at once; does the list jump?), X-3 B, and the Undo windows. Note your preference for each.
