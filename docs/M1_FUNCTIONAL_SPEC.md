# M1 — Functional Specification

> **PROPOSAL — not approved.** Technology-neutral specification for the first useful LifeOps release. It does not modify `DECISIONS.md`, `MVP.md` or any accepted decision (D-001 – D-012), and it does not select a mobile technology or a backend.
> Companion document: [`M0_PRODUCT_VALIDATION.md`](M0_PRODUCT_VALIDATION.md). Its exit criteria must be met before implementation starts.
> Dates in examples are illustrative. 2026-11-01 is a Sunday; 2026-11-05 is a Thursday.

## Decision summary

**Confirmed product-owner constraints**

- M1 focuses on everyday tasks, recurring chores and completion history. Time tracking is not the primary feature.
- Fast discovery and launch are central: Favorites and basic Search belong to the first milestone.
- A usable export **and restore** round trip must exist before the owner relies on the app daily.
- An undated one-off task must be easy to find right after creation.
- An import integrity failure or an orphan execution reference blocks normal import. Unrelated profiles are never mixed without informed confirmation. Any recovery path is explicit and never silently overwrites valid records.
- No server and no backend in M1. The client technology is chosen after the M0 spike.
- History does not change silently when a task definition is edited. A missed task is not a completed task. Tracked, manual and estimated time stay conceptually distinct in future releases (M1 stores no time data). No AI assumptions.

**Needs product-owner approval** (these extend accepted decisions D-005, D-006 and D-007 and do not replace them)

| # | Proposal | Default if not discussed |
|---|---|---|
| AP-1 | Four task kinds: `one_off`, `daily` (target per day), `interval` (from actual completion, D-007) and **`as_needed`** (no schedule; the natural home for frequently launched tasks). `as_needed` is the only addition beyond the owner's scope list. | include `as_needed` |
| AP-2 | Recurrence rules in §C: early **and** late completion both move the next due date; month arithmetic clamps to month end; a daily task leaves no debt for missed days; snooze never changes a due date. | as written |
| AP-3 | Local-date rule: the completion date is the owner's local date at recording, stored and never recomputed; fixed 00:00 day boundary in M1. | as written |
| AP-4 | History stability: task edits are prospective and never touch executions; deletion is soft; M1 shows no past-day compliance or streaks. | as written |
| AP-5 | Home layout: Today with Overdue, Today, Quick (Favorites + Recents), a compact **Anytime** section, Upcoming and Done today; separate Complete control; Undo instead of confirmation. Final details follow the M0 results. | as written |
| AP-6 | Import: an integrity failure or an orphan execution reference blocks normal import; *Restore from export* adopts the file's `profile_id`; a *Merge* across different profiles needs informed confirmation; an explicit, add-only **Advanced Recovery** (recovery import, orphan repair) is the only place where placeholder tasks are created (§F.4). | as written |
| AP-7 | Gates: real data is relied on only after milestone M1.2 passes its round-trip tests; backend work starts only after a 14-day usefulness gate (§E, M1.5). | as written |

**Defaults that can change at any time without approval:** Anytime shows 5 items; Undo window 8 s; snooze presets (Tomorrow, In 3 days, Next week); task name shown in history is the current name; ordering inside sections is favorites first, then name; horizon default 7 days.

**Still open:** Is M1 Android-only? Is a "daily tasks with quantities" workaround acceptable (e.g. 45 pushups as a daily target of 3)? Is a daily digest notification needed (from the M0 live trial)?

## A. Scope

**In M1:** task catalog (create, edit, archive/restore) · one-off tasks (with or without due date) · daily tasks with a completion target · interval tasks measured from the latest actual completion · fast completion with Undo · Favorites, Recents and Search · Today and Upcoming · Snooze · one Execution record per completion · correcting and removing executions · optional notes · local persistence · JSON export, import and recovery.

**Deferred, but the model must not block them:** timers, pause/resume, tracked/manual/estimated time, execution parameters, measurements, inventory, workouts, project analytics, notifications, AI integrations, synchronisation and the .NET backend. Extension points are in §B.5.

## B. Domain model

### B.1 Glossary

| Term | Meaning |
|---|---|
| **Task** | A reusable definition: name, schedule kind and parameters, favorite flag, snooze state, archive state. Edits are prospective (D-005). |
| **Execution** | One recorded completion of one task. A fact; created only by an explicit user action. |
| **Recurrence rule** | The schedule part of a Task: `one_off`, `daily`, `interval` or `as_needed`. |
| **Completion date (`completed_on`)** | The owner's local calendar date of the completion at the time it happened. Basis for all day and recurrence logic. Stored, never recomputed. |
| **Completion time (`completed_at`)** | The instant the owner says it was done. Optional when only the date is known. |
| **Recording time (`recorded_at`)** | When the record was created in the app. Immutable. For a backdated completion it is later than `completed_on`. |
| **Snooze** | `snoozed_until`: hides a task from Today and Upcoming until that date. Never creates an execution and never changes a due date. |
| **Archive** | Retires a task. It disappears from Today, Quick and Search; history stays; it can be restored. |
| **Profile** | The local data set, identified by `profile_id`. Exports carry it so imports can tell related data from unrelated data. |
| **Restore from export** | The import mode that loads an export into an empty store. It is a different thing from restoring an archived task or a deleted execution. |
| **Live execution** | An execution with no `deleted_at`. Every derivation uses live executions only. |
| **History** | Live executions (deleted ones stay recoverable until *Erase all data*). |
| **today (T)** | The current local date from the device clock and time zone. |

### B.2 Entities

**Task:** `id` (UUID, client-generated) · `name` (1–100 chars after trimming) · `aliases` (0–10 strings of 1–40 chars, searchable) · `is_favorite` · `schedule_kind` (`one_off | daily | interval | as_needed`) · `due_on` (date, `one_off` only, optional) · `daily_target` (1–20, `daily` only) · `interval_count` (1–365) and `interval_unit` (`day | week | month`) (`interval` only) · `first_due_on` (date, `interval` only, default = creation date, used while the task has no live execution) · `snoozed_until` (date, not for `as_needed`) · `archived_at` · `created_at` · `updated_at`. Fields that do not belong to the task's kind are empty.

**Execution:** `id` (UUID) · `task_id` · `task_name_snapshot` (informational, for export and recovery) · `completed_on` (date, required) · `completed_at` (UTC instant, optional) · `time_zone` (IANA id of the owner's zone when it happened) · `utc_offset_minutes` (informational) · `recorded_at` · `updated_at` · `deleted_at` · `note` (≤ 1000 chars).

**Settings:** `upcoming_horizon_days` (0–30, default 7). **Local profile:** `profile_id` (UUID identifying this data set: created at first launch, replaced by *Erase all data*, adopted from the file by *Restore from export*, never changed by Merge), `schema_version`, `last_export_at`, `last_export_counts`.

### B.3 Relationships

Task 1 — * Execution through `task_id`. Nothing else in M1.

### B.4 Invariants

1. Every Execution references an existing Task (archived included). Executions are created only by an explicit user action (Complete, Add completion, restoring a deleted execution, Import), never by the schedule, a snooze, a missed day or app start. **A missed task is not a completed task.**
2. Derived state (due date, overdue, progress, done-today) is **never stored**. It is computed from live executions, the task, Settings and T.
3. `completed_on` is set at recording time and never recomputed. Through the UI it cannot be in the future.
4. `recorded_at` never changes.
5. Editing a Task never modifies an Execution. A rename changes display only; a schedule change affects the future only.
6. Deletion is soft. Deleted executions take part in no derivation. *Erase all data* is the only permanent removal.
7. An archived task receives no new executions through the UI; its executions stay visible in History.
8. `snoozed_until`, when set, is later than T at that moment.
9. Identifiers are unique, immutable and never reused. Instants are UTC; dates are calendar dates.
10. Names are non-empty after trimming.

### B.5 Extension points (kept open, not designed)

Optional time fields on Execution later (started/ended and a time-source value; "absent" means *no time recorded*, never zero, so nothing estimated can pass as observed, D-006) · parameter values referencing an Execution · a project reference on Task · `updated_at` and soft deletion already suit later synchronisation · `profile_id` becomes an account id (a per-row owner is added when an account concept exists, which is the M1 reading of D-002).

## C. Recurrence semantics

Notation: L = live executions of the task; `last_done` = latest `completed_on` in L (or none); H = horizon days; *hidden* = `snoozed_until` is set and T < `snoozed_until`.

| Kind | Rules |
|---|---|
| **`one_off`** | *Done* if L is non-empty, else *open*. Open and not hidden: no `due_on` → **Anytime**; `due_on` < T → Overdue; = T → Today; T < `due_on` ≤ T+H → Upcoming. The completion is dated when it was done, never the due date. Reopening means deleting the execution. |
| **`daily`** | progress = live executions with `completed_on` = T. Not hidden and progress < target → Today, shown "k/N". progress ≥ target → Done today. A day without enough completions leaves no debt and never appears as overdue. |
| **`interval`** | `due_on` = `last_done` + interval, or `first_due_on` if there is no live execution. Early and late completion both move the next due date from the actual completion date (D-007). Buckets as for a dated one-off. "At least weekly" and "every 7 days" use the same rule. |
| **`as_needed`** | No due logic. Never Overdue, Today or Upcoming. Appears in Quick (when favorite or recent), Search and the catalog, with a "×N today" status. The Complete control is always available. |

**Interval arithmetic.** Days and weeks add calendar days (a week is 7). Months add calendar months and clamp to the last day of the target month (Aug 31 + 1 month = Sep 30). There is no memory (Jan 31 + 1 month = Feb 28, then + 1 month = Mar 28). A DST change never moves a due date, because arithmetic is on dates, not on 24-hour spans.

**Satisfaction guard.** When the current obligation is already satisfied (one-off done; daily at target; interval completed today) the Complete control shows **Done**. An extra completion needs an explicit action in task details. This prevents accidental duplicates.

**Snooze.** Presets are Tomorrow, In 3 days, Next week and Pick date; "Skip today" for `daily`. Snooze hides the task until `snoozed_until`, leaves `due_on`, progress and history untouched, and a still-overdue task reappears with its true lateness. Creating a live execution with `completed_on` = T clears the snooze; backdated completions and restores do not. Unsnooze clears it. There is one snooze value per task and no snooze history. Snooze (hide) and "Change due date" (an edit of a one-off) are different actions and are labelled differently.

**Backdating and corrections.** A completion can be added for any date ≤ T, including dates before the task was created. `last_done` is the latest `completed_on`, regardless of recording order. A backdated completion earlier than `last_done` does not move `due_on`. Two executions on the same date do not move it either. Editing or deleting the latest completion recomputes `due_on` from the new latest, or from `first_due_on` if none is left. `first_due_on` is ignored once any live execution exists.

**Task edits.** Changing an interval recomputes the current `due_on` immediately (the edit form shows the new value; this is current state, not history). Changing `daily_target` affects today's progress display and future days only. Changing kind is allowed and clears the old kind's fields; existing executions are untouched. M1 shows no past-day compliance, which would need dated schedule revisions.

**Dates and time zones.** T comes from the device clock and zone; the day boundary is 00:00 local in M1. `completed_on` is computed once at recording from the zone then in force. A non-existent local time (DST gap) shifts forward; an ambiguous one takes the earlier instant. Editing a time of day uses the execution's stored `time_zone`. The app re-evaluates T when it returns to the foreground, when the zone changes and at local midnight while open; nothing else changes at midnight.

**Edge: zone change moving "today" backwards.** A completion recorded on 2026-11-06 in Pacific/Auckland, viewed later in Europe/Berlin where T is 2026-11-05, has `completed_on` > T. It is kept as written, counts when that date is T, and feeds `last_done`. This is a known limitation and is not silently corrected.

**Restart after missed days.** Opening the app applies the rules above to stored facts and the current date only. No execution is created and nothing is modified. Daily tasks show today's progress only; interval and one-off tasks appear once as overdue with their true lateness; ended snoozes reappear.

**Examples (illustrative)**

| Rule | Example | Result |
|---|---|---|
| On time (14 days) | Done Oct 10 | due Oct 24 |
| Early | Done Oct 10, then Oct 20 | due Nov 3 |
| Late | Done Oct 10, then Nov 1 | due Nov 15 |
| Month clamp | Aug 31 + 3 months · Jan 31 2026 + 1 month · Jan 31 2028 + 1 month | Nov 30 · Feb 28 · Feb 29 2028 |
| Daily target 2 | Done 08:00 and 22:10 on Nov 5 | 1/2, then 2/2 |
| Missed day | Daily done Nov 4, nothing Nov 5 | Nov 5 shows 0/N; Nov 4 is not flagged |
| Snooze | Due Nov 3, today Nov 5, snooze to Nov 8 | hidden Nov 5–7; Nov 8 "overdue 5 days"; due still Nov 3 |
| Backdate | Last done Oct 24, add Nov 4 (T = Nov 5) | due Nov 18 |
| Delete latest | Done Oct 24 and Nov 4; delete Nov 4 | due Nov 7 |
| DST | 7-day interval, done Sat 2026-03-28 23:30 Europe/Berlin | `completed_on` Mar 28; due Sat Apr 4 |

## D. Mobile UX behaviour

Technology-neutral; no polished visual design yet.

**Navigation.** Tabs: **Today · Tasks · History**; Settings through a menu. A search entry on Today and in Tasks; a "+" button on Today and Tasks.

**Today sections, in display order:** Overdue · Today · Quick · Anytime · Upcoming · Done today; a footer link "Snoozed (n)".

- **Quick** = Favorites (not archived), then Recents (most recently completed, not archived), up to 8 rows, skipping tasks already placed above.
- **Anytime** = open one-offs without a due date, newest first, up to 5 rows, with "Show all (n)" beyond that. It is hidden when empty.
- **Placement precedence** (a task appears once): Overdue > Today > Done today > Anytime > Upcoming > Quick. `as_needed` tasks are never in Done today; they stay in Quick with "×N today".
- Order inside a section: favorites first, then name. Overdue and Upcoming are sorted by `due_on` ascending.

**Interaction rules**

- **Complete and edit are separate.** The leading Complete control completes. The row body opens details. "⋯" holds Snooze, Add completion, Edit, Archive. Swipes are accelerators only.
- **Undo instead of confirmation** for Complete, Snooze, Archive, Delete and Restore: a single-slot snackbar (8 s; 15 s with a screen reader). Dialogs are reserved for *Erase all data* (typed confirmation), import choices and unrecoverable errors.
- **Completed rows stay in place** during the current screen session and re-sort on re-entry, foreground or day change.
- **Debounce:** a control ignores repeat activation for 600 ms.
- **Minimal creation:** name + Save. Everything else is optional and collapsed.
- **Interruption recovery:** create and edit drafts survive backgrounding, rotation and process death until saved or cleared.
- **Status text never relies on colour alone:** "Overdue N days", "Today", "1/2 today", "Due in N days", "Snoozed until …", "Done today", "×N today".

**Accessibility.** Touch targets ≥ 48 dp with ≥ 8 dp spacing; text scales to 200% without losing function; contrast ≥ 4.5:1; screen-reader labels carry state ("Complete Vacuum, overdue 2 days").

**Empty and error states.** First run ("Add your first task"); nothing due; no search results (with "Create '…'"); save failure (banner "Couldn't save. Retry"; the UI reverts, nothing is lost silently); storage unavailable at startup (recovery screen, §F.3); invalid import (report, nothing written); future date (inline message).

## E. Milestones, features and acceptance criteria

Five milestones, each usable on the owner's phone and each delivering visible value. No milestone builds infrastructure for a later one. Acceptance criteria (AC) are checked by the scenarios in §G.

### M1.1 Launcher

**Value:** a fast launcher: create a task in seconds, find it again, complete it with one tap, undo a mistake.
**Includes:** quick create (Once with due None/Today/Tomorrow/Pick, or As needed), edit, archive/restore, Today with all sections for one-off and as-needed tasks, Complete with Undo, Favorites, Recents, basic Search with create-from-search, Tasks list with filters (Open / Done / Snoozed / Archived), task details with the last 5 completions (each can be deleted with Undo), minimal Settings (horizon), local persistence.

- **CR-1** Save is disabled while the trimmed name is empty. **CR-2** A duplicate name (normalised) shows a non-blocking warning. **CR-3** Name + Save creates a task (default: Once, no due date). **CR-4** A dismissed or interrupted sheet keeps its draft until saved or cleared. **CR-5** The task is persisted before the sheet closes; on a storage failure the sheet stays open with an error. **CR-6** Creating from a search "Create 'X'" prefills the name.
- **AN-1** An undated one-off appears in Today's **Anytime** section immediately after creation, with no restart or refresh. **AN-2** The new item is highlighted briefly and a snackbar "Added to Anytime · Show" scrolls to it. **AN-3** It is also found by Search and listed under Tasks → Open. **AN-4** Anytime lists newest first, at most 5, plus "Show all (n)".
- **ED-1** No task edit changes any Execution (compared before and after). **ED-2** Aliases are searchable right after saving. **ED-3** The edit form shows the recomputed next due date.
- **AR-1** An archived task disappears from Today, Quick and Search and stays in the Archived filter. **AR-2** Its executions stay in History. **AR-3** Restore recomputes state from facts; a still-future snooze is kept. **AR-4** Undo restores the exact previous state.
- **CO-1** One tap on the Complete control creates exactly one execution; success is shown only after the commit. **CO-2** Undo restores all derived state, including `snoozed_until`. **CO-3** A kill right after the tap leaves either a complete record or none. **CO-4** A repeat tap within 600 ms is ignored. **CO-5** A satisfied task shows Done instead of the control (as-needed excepted). **CO-6** The snackbar offers Note; completing never asks for one.
- **TD-1** Each task appears once, in the section given by the precedence rule. **TD-2** Overdue items show their true lateness. **TD-3** Upcoming shows `T < due_on ≤ T+H`; H = 0 hides it. **TD-4** After foreground or midnight, sections and progress are recomputed without user action.
- **FV-1** Starring updates Quick immediately. **FV-2** Deleting a task's only execution removes it from Recents; archiving removes it from Favorites and Recents.
- **SE-1** Matching ignores case and diacritics ("cafe" finds "Café"). **SE-2** Alias matches are returned and labelled. **SE-3** Ranking: exact name, name prefix, word prefix, name substring, alias exact, alias prefix, alias substring; ties by favorite, then most recent completion, then name. **SE-4** An empty query shows Recents; a final "Create '<query>'" row appears unless a normalised exact name exists. **SE-5** Results appear from the first character and carry the same Complete control. **SE-6** p95 keystroke-to-render ≤ 100 ms at 2,000 tasks on the owner's phone.
- **DT-1** Task details show status, the last 5 completions and the actions; deleting a completion offers Undo; deleting a one-off's only completion reopens it.
- **ST-1** The horizon setting accepts 0–30.

### M1.2 Safety net

**Value:** data can leave the phone and come back. **Reliance gate:** the owner relies on LifeOps for real records only after this milestone's tests pass on the owner's phone, including *Restore from export* into a freshly erased installation. Before then, only data whose loss is acceptable is entered.
**Includes:** export, import (*Restore from export* and Merge) with dry run, integrity and orphan-reference checks and `profile_id` handling, Advanced Recovery (recovery import and orphan repair), startup integrity check and recovery screen, *Erase all data*, last-exported indicator, in-app backup note.

- **EX-1** Export contains all tasks (archived included), all executions (deleted included, flagged), settings, `profile_id`, counts and an integrity digest (§F.4). **EX-2** A saved or shared file outside app-private storage is reachable in ≤ 3 taps from Today. **EX-3** `last_export_at` is updated only after the file is confirmed written. **EX-4** After ≥ 20 new executions or 14 days of activity since the last export, Today shows a dismissible note "Not backed up recently" (no notifications).
- **IM-1** Normal import refuses any file that fails validation, the integrity check or the orphan-reference check (an execution whose task is in neither the file nor the store), and writes nothing. **IM-2** A dry run reports counts to add, skip and conflict, errors and warnings, and the file's profile id, export date and counts, with no writes. **IM-3** *Restore from export* works only into an empty store, and the store then adopts the file's `profile_id`. **IM-4** *Merge* into a store with the **same** `profile_id` needs no extra prompt. *Merge* with a **different** `profile_id` shows a mixed-profile warning (both profile ids in short form, the file's export date, the dry-run counts) and writes only after explicit confirmation; the default action is Cancel and Cancel writes nothing. A merge never changes the store's own `profile_id`. **IM-5** *Merge* adds missing records, skips identical ones and keeps the existing record on a conflict; replacing existing records with imported ones needs an explicit choice. **IM-6** Importing the same file twice adds nothing the second time. **IM-7** Apply is atomic.
- **RC-1** Advanced Recovery is reachable only through Settings → Data → Advanced, never through the normal Import action. It holds two explicit actions, *Recovery import* and *Repair orphan executions*, and it is the only place where placeholder tasks are created. **RC-2** Recovery import is add-only: records whose id already exists are skipped and never replaced. **RC-3** It names the failed checks and shows the counts to add, skip and exclude before an explicit confirmation; if the file's `profile_id` differs from the store's, or is missing or invalid, it also shows the mixed-profile warning of IM-4. **RC-4** Records failing structural validation are excluded and listed with the reason. **RC-5** An execution whose task is in neither the file nor the store is attached to an archived `as_needed` placeholder task that takes the missing task's id and is named "Recovered: <name snapshot of its most recent execution>", so repeating the recovery adds nothing. Every placeholder is listed in the report. **RC-6** Recovery import is atomic and shows a report afterwards.
- **RC-7** At startup the app checks that storage opens, the schema version is supported and every execution has a task. On failure it shows a recovery screen with "Try again", "Import from export file", "Export raw data" (if readable) and a link to Advanced Recovery, and **never deletes or overwrites the damaged store**. Orphan executions found in the store are never repaired automatically. **RC-8** *Repair orphan executions* lists them, asks for explicit confirmation, attaches them to placeholder tasks by the rule in RC-5 and changes nothing else.
- **RC-9** *Erase all data* needs a typed confirmation, offers an export first and creates a new profile id.

### M1.3 Routines and chores

**Value:** daily routines and interval chores resurface by themselves, measured from what was actually done.
**Includes:** `daily` tasks with a target (k/N, extra completion, Skip today), `interval` tasks (creation with first due, Overdue/Upcoming, month arithmetic), Snooze and Unsnooze, day rollover, schedule edit with due-date preview. The creation sheet gains Daily and Repeats.

- **DY-1** A daily task shows k/N and moves to Done today at the target. **DY-2** Extra completions need "Add another" in details (date = today). **DY-3** Missed days leave no overdue entry and no record. **DY-4** Raising the target mid-day gives k/(N+1) and changes nothing in the past. **DY-5** Crossing midnight resets the display to 0/N.
- **IN-1** `due_on` follows §C for early, late, backdated and edited completions. **IN-2** A new interval task is due on `first_due_on` (default today). **IN-3** Month clamping matches the examples. **IN-4** After days away the task appears once as overdue by its true lateness.
- **SN-1** Snooze hides until `snoozed_until` without touching `due_on` or history. **SN-2** Today and earlier dates cannot be chosen. **SN-3** Undo restores the previous value. **SN-4** After the snooze ends an overdue task reappears with its true lateness. **SN-5** "Skip today" sets tomorrow and records nothing. **SN-6** Completing with date = T clears the snooze; Undo restores it. **SN-7** As-needed tasks do not offer Snooze.

### M1.4 History and corrections

**Value:** trust in the record: anything wrong can be found and fixed.
**Includes:** global and per-task History, Add completion (backdated or extra), Edit execution (date, optional time, note, task), Delete and Restore with a "Show deleted" view, notes.

- **HI-1** History lists live executions by `completed_on` descending, then `completed_at` (missing last), then `recorded_at`, with day headers and a task filter; archived tasks are included. **HI-2** The first screen renders in ≤ 300 ms with 10,000 executions. **HI-3** Deleted items appear only with the toggle on.
- **AD-1** Add completion accepts any date ≤ T (before task creation allowed) and an optional time; a date-only entry stores no `completed_at`. **AD-2** `recorded_at` is the time of entry. **AD-3** It is not offered for archived tasks or for an already-done one-off. **AD-4** `due_on` follows the latest `completed_on` (SM-16, SM-17).
- **EE-1** A future date is rejected inline. **EE-2** After an edit the derived state of every affected task is recomputed. **EE-3** `recorded_at` never changes. **EE-4** Changing the task recomputes both tasks and resets `task_name_snapshot` to the new task's name.
- **DL-1** Deleting removes the execution from every derivation, with Undo. **DL-2** Restore returns the exact previous state and does not touch `snoozed_until`. **DL-3** Deleted executions survive export and import.
- **NT-1** A note of up to 1000 characters can be added from the snackbar or later in the edit sheet.

### M1.5 Hardening and usefulness gate

**Value:** the app is dependable enough for the 14-day trial and for later growth.
**Includes:** typo-tolerant search (edit distance ≤ 1 for queries of 4+ characters; optional here, and moved into M1.1 if the M0 rule on Search usage triggers), accessibility pass, DST and time-zone suites, migration fixtures, performance checks.

- **HD-1** The §G time-zone fixtures all pass on the owner's phone. **HD-2** The accessibility rules in §D hold with font scale 200% and a screen reader. **HD-3** A fixture store from each earlier schema version migrates without loss. **HD-4** Performance targets (SE-6, HI-2, cold start ≤ 3 s p95) hold with 2,000 tasks and 10,000 executions.
- **Usefulness gate (AP-7):** the owner uses the build instead of the previous method for 14 consecutive days and records completions per day, corrections per day, unrecorded completions and the biggest annoyance each week. Backend work starts only after a written decision that the gate passed, or after M1 is revised.

## F. Persistence and data safety

### F.1 Atomicity and unexpected closure

Every user action is one all-or-nothing transaction: create, edit, complete (insert execution + clear snooze + touch `updated_at` if the snooze changed), Undo, edit or delete or restore an execution, archive or restore, import apply, erase. The UI reports success only after the commit, and commits must feel instant (target ≤ 100 ms). Confirmed records survive process termination; surviving power loss depends on the storage engine and is checked manually in the spike. The in-memory Undo is lost on a kill; the completion stays and can be deleted in History.

### F.2 A local copy is not a backup

The on-device store is a working copy. It does not survive uninstall, clearing app data or device loss, and, depending on the technology, may be evicted. A backup is an export file kept outside app-private storage, ideally on another device or service. M1 provides manual export, a "last exported" indicator and an in-app reminder note. Scheduled automatic backups are out of scope.

### F.3 Startup checks and schema evolution

See RC-7 for the startup check. Schema rules: changes are additive first (new optional fields with a defined "absent" meaning); migrations are forward-only and transactional and run after taking a copy of the store; no stored value is ever reinterpreted (a changed meaning needs a new field); every older export format stays importable and a golden export from each released version is kept as a test fixture. Archived tasks and soft-deleted executions are never purged automatically.

### F.4 Export format and import rules

The export is a single JSON file. Format version 1 already describes all four task kinds, so later milestones add no format change.

```json
{
  "format": "lifeops-export",
  "format_version": 1,
  "schema_version": 1,
  "exported_at": "2026-11-05T09:30:00Z",
  "app_version": "0.1.0",
  "profile_id": "00000000-0000-4000-8000-000000000001",
  "settings": { "upcoming_horizon_days": 7 },
  "counts": { "tasks": 1, "executions": 1 },
  "tasks": [
    {
      "id": "00000000-0000-4000-8000-0000000000a1",
      "name": "Change bed linen",
      "aliases": ["sheets"],
      "is_favorite": false,
      "schedule": { "kind": "interval", "interval": { "count": 2, "unit": "week" }, "first_due_on": "2026-11-05" },
      "snoozed_until": null,
      "archived_at": null,
      "created_at": "2026-11-05T09:00:00Z",
      "updated_at": "2026-11-05T09:00:00Z"
    }
  ],
  "executions": [
    {
      "id": "00000000-0000-4000-8000-0000000000b1",
      "task_id": "00000000-0000-4000-8000-0000000000a1",
      "task_name_snapshot": "Change bed linen",
      "completed_on": "2026-11-05",
      "completed_at": "2026-11-05T09:20:00Z",
      "time_zone": "Europe/Berlin",
      "utc_offset_minutes": 60,
      "recorded_at": "2026-11-05T09:20:01Z",
      "updated_at": "2026-11-05T09:20:01Z",
      "deleted_at": null,
      "note": null
    }
  ],
  "integrity": { "algorithm": "sha-256", "digest": "<hex SHA-256 of the canonical JSON of this document without the integrity field>" }
}
```

Instants are RFC 3339 UTC, dates are `YYYY-MM-DD`, identifiers are UUID strings. The canonical form for the digest is UTF-8 with sorted object keys and no insignificant whitespace. The digest detects accidental damage and hand edits; it is not a security feature. The `schedule` object holds only the fields of its kind.

**Normal import checks**

| Check | Result |
|---|---|
| Valid JSON, `format` = `lifeops-export`, supported `format_version` (newer files are refused with "created by a newer version") | **Blocks** |
| Required fields, types, enum values, date and instant formats, `profile_id` present and a valid UUID, schedule fields consistent with the kind, name rules, no duplicate ids | **Blocks** |
| **Integrity: digest missing or not matching, or `counts` not matching the content** | **Blocks** |
| **Orphan reference: an execution refers to a task that is in neither the file nor the store** | **Blocks** (the only way to bring such records in is Advanced Recovery) |
| `completed_on` inconsistent with `completed_at` and `time_zone`; `completed_on` in the future; unknown extra fields; possible duplicate task names with different ids | Warning: imported unchanged, listed in the report |

A blocking result writes nothing and the report says which check failed.

**Profile rules.** Each store has one `profile_id` that identifies its data set. It is created at first launch, replaced by *Erase all data*, and carried by every export.

| Action | File's `profile_id` | Behaviour |
|---|---|---|
| *Restore from export* (store must be empty) | any valid id | Allowed. The dry run shows the file's profile id, export date and counts. On success the store **adopts the file's `profile_id`**, so later exports continue the same lineage. |
| *Merge* | same as the store's | Allowed with no extra prompt. |
| *Merge* | different | Treated as an unrelated data set. A mixed-profile warning shows both profile ids (short form), the file's export date and the dry-run counts. Nothing is written unless the owner explicitly confirms; the default action is Cancel, and Cancel writes nothing. |
| Any normal import | missing or not a UUID | Blocked as a structural error. |

A merge never changes the store's own `profile_id`, and imported records keep their ids.

**Merge rules.** Records are matched by `id`: absent records are added, identical ones skipped, and a differing existing record is kept unless the owner explicitly chooses "use imported". Executions are never merged by content; two executions with different ids on the same task and date both stay. Importing the same file twice adds nothing the second time.

**Advanced Recovery (explicit exceptions).** Settings → Data → Advanced holds two actions, each with a plain-language warning. Neither is reachable from the normal Import action, and this is the only place where placeholder tasks are created.

1. **Recovery import**, for a file that fails the integrity check or the orphan-reference check, or was edited by hand. It is **add-only**: records whose id already exists are skipped and never replaced. Each record is still validated structurally, and invalid ones are excluded and listed with the reason. A file that is not valid JSON or has the wrong `format` cannot be recovered this way. The `profile_id` rule above applies (a different, missing or invalid id needs the mixed-profile confirmation). An execution whose task is in neither the file nor the store is attached to an archived `as_needed` placeholder task that takes the missing task's id and is named "Recovered: <name snapshot of its most recent execution>", so repeating the recovery adds nothing. The action names the failed checks and shows the counts to add, skip and exclude before an explicit confirmation, runs atomically and ends with a report that lists every placeholder.
2. **Repair orphan executions** already in the current store, using the same placeholder rule after explicit confirmation. Nothing else is changed.

## G. Test strategy

**Layers (kept proportionate to a one-person project)**

1. **Domain unit tests:** pure functions with an injected clock and time zone, table-driven from the scenario matrix. Property checks: `due_on` does not depend on the order of recording; delete then restore returns the same state; recomputing from scratch equals incremental recomputation; same-day duplicates never move `due_on`; Undo of every undoable action restores the full pre-action state.
2. **Storage tests on the real storage engine:** abort mid-transaction leaves state unchanged; killing the process 30× right after Complete loses nothing; a damaged or newer-schema store opens the recovery screen without being touched; update-over-existing keeps data; migration from fixture stores; disk full shows an error and writes nothing partial.
3. **Export/import tests:** export, erase, *Restore from export*, export again: same content except `exported_at`, `app_version` and the digest; idempotent import; merge conflicts both ways; `profile_id` handling (restore adopts it; a same-profile merge needs no prompt; a different-profile merge needs confirmation and writes nothing on Cancel; a missing or invalid id is refused by normal import); tampered file (one changed character) is **refused** by normal import and accepted only by the recovery import, add-only and never replacing existing records; orphan executions are refused by normal import and attached to placeholders only by Advanced Recovery, idempotently; malformed corpus (truncated JSON, wrong types, duplicate ids, invalid enums, newer `format_version`, invalid dates, mismatching counts); the golden v1 file imports in every later version; 5,000 executions export and import in ≤ 5 s.
4. **UI acceptance on a device:** the headline journeys with tap counts, accessibility settings, and the interruption cases (kill, background, rotation, midnight).

**Date fixtures**

| Fixture | Cases |
|---|---|
| Europe/Berlin 2026-03-29 (02:00→03:00) and 2026-10-25 (03:00→02:00) | completions before and after; a non-existent time shifts forward; an ambiguous time takes the earlier instant; a 7-day interval across the change keeps its calendar dates |
| America/New_York 2026-03-08 and 2026-11-01 | the same cases; two completions at 01:30 EDT and 01:30 EST keep their order and both belong to Nov 1 |
| Pacific/Auckland (UTC+13 in November) | late evening UTC is the next local day; the "today moves backwards" edge above |
| Asia/Kolkata (UTC+5:30, no DST) | half-hour offset; midnight boundary |
| Midnight and leap day | 23:59:59 vs 00:00:00; app open across midnight; 2028-02-29 as completion date and as interval target |

**Scenario matrix** (T = today; H = 7 unless stated; "Exec(date)" is a live execution with that `completed_on`)

| ID | Setup | Action | Expected |
|---|---|---|---|
| SM-01 | One-off due Nov 7, T = Nov 5 | Open Today; complete | Upcoming "in 2 days"; then Done today, dated Nov 5 |
| SM-02 | One-off due Nov 3, T = Nov 5 | Complete | Overdue 2 days; completion dated Nov 5 |
| SM-03 | One-off, no due date | Create it | Appears in Anytime immediately, highlighted, snackbar "Added to Anytime · Show" |
| SM-04 | One-off completed today | Delete the execution | Open again with its old due date; Undo brings the completion back |
| SM-05 | Daily target 1 | Complete once | 1/1, Done today; the control shows Done |
| SM-06 | Daily target 2 | Complete at 08:00 and 22:10; then "Add another" | 1/2, 2/2, 3/2 |
| SM-07 | Daily target 2, Exec(Nov 4) once | Open Nov 5 | 0/2; Nov 4 is not flagged |
| SM-08 | Daily target 1 done today | Raise target to 2 | 1/2; past executions unchanged |
| SM-09 | Interval 14 d, first due Nov 5, no exec, T = Nov 5 | Complete | due Nov 19 |
| SM-10 | Interval 14 d, Exec(Oct 10) | Complete on Oct 20 | due Nov 3 |
| SM-11 | Same | Complete on Nov 1 | due Nov 15 |
| SM-12 | Interval 14 d, Exec(Oct 10), T = Nov 5 | Open | One entry: overdue 12 days |
| SM-13 | Interval 1 month | Exec(2026-01-31) · Exec(2028-01-31) · 3 months from Exec(2026-08-31) | Feb 28 2026 · Feb 29 2028 · Nov 30 2026 |
| SM-14 | Interval 14 d, Exec(Nov 4) | Add completion dated Oct 30 | due stays Nov 18 |
| SM-15 | Interval 14 d, Exec(Oct 24), T = Nov 5 | Add completion dated Nov 4 | due Nov 18 |
| SM-16 | Interval 7 d, two Exec(Nov 5) | Delete one, then both | due Nov 12 after the first; after both, earlier executions or `first_due_on` apply |
| SM-17 | Interval 14 d, Exec(Oct 24), Exec(Nov 4) | Delete Nov 4 · edit Nov 4 to Nov 2 | due Nov 7 · due Nov 16 |
| SM-18 | T = Nov 5 | Edit a date to Nov 9 | Rejected inline |
| SM-19 | Interval due Nov 3, T = Nov 5 | Snooze until Nov 8 | Hidden Nov 5–7 and listed under Snoozed; Nov 8 overdue 5 days; due still Nov 3 |
| SM-20 | Snoozed until Nov 10 | Complete, then Undo | Snooze cleared, then restored to Nov 10; execution removed |
| SM-21 | Daily task | "Skip today" | Hidden today; tomorrow 0/N; no execution and no skip record |
| SM-22 | T = Nov 5 | Snooze to Nov 5 or earlier | Not selectable |
| SM-23 | Overdue interval task with history | Archive, then Restore | Gone from Today and Search; history kept; returns overdue |
| SM-24 | Task "Vacuum" with executions | Rename | Executions unchanged |
| SM-25 | Interval 14 d, Exec(Oct 24) | Change to 28 d · change a done one-off with Exec(Oct 24) to interval 14 d | due Nov 7 → Nov 21 · due Nov 7; past executions unchanged |
| SM-26 | Interval 7 d, Europe/Berlin | Completion 2026-03-28 23:30 local | `completed_on` Mar 28; due Apr 4 |
| SM-27 | America/New_York, daily target 2 | Completions at 01:30 EDT and 01:30 EST on 2026-11-01 | Both Nov 1; ordered by `completed_at`; 2/2 |
| SM-28 | Daily target 1 | Completions at 23:59:59 and 00:00:00 | Different days; separate progress |
| SM-29 | App open at 23:58 with 1/1 done | Cross midnight | At 00:01 shows 0/1 |
| SM-30 | Execution with `completed_on` > T after a zone change | Open Today | Kept; counts when that date is T; no error |
| SM-31 | No activity Nov 6–11 | Open Nov 12 | No executions created; daily shows 0/N for Nov 12; interval and one-off overdue once; ended snoozes reappear |
| SM-32 | As-needed task | Complete 3× in a day | 3 executions; never overdue; stays in Quick with "×3 today" |
| SM-33 | Existing "Vacuum" | Create "vacuum" | Warning, still savable |
| SM-34 | Interval due in 10 days, H = 7 | Open Today | Not in Upcoming; still in Tasks |
| SM-35 | Favorite and recent tasks exist | Open Today | Quick shows favorites then recents, no task shown twice |
| SM-36 | Tasks "Café", "Vacuum", alias "sheets" | Search "cafe", "vac", "shee", "" | Each found by name or alias; empty shows Recents; a "Create '…'" row when there is no exact match |
| SM-37 | Store with data | Export, erase, *Restore from export* | Same tasks and executions, including archived and deleted; the store adopts the file's profile id |
| SM-38 | Export file | Change one character, normal import | Refused with the failed check named; nothing written |
| SM-39 | Same tampered file, store has valid records | Recovery import | Add-only; existing ids skipped, never replaced; report shown |
| SM-40 | Valid export | Import twice (merge) | Second import adds nothing |
| SM-41 | Export with an execution whose task is missing | Normal import | Refused naming the orphan check; nothing written |
| SM-42 | Same file | Recovery import | The execution is attached to an archived placeholder "Recovered: …" that takes the missing task's id; the report lists it; a second run adds nothing |
| SM-43 | Store with profile A; export from profile B | Merge | Mixed-profile warning with both ids and the counts; Cancel writes nothing; confirming merges and the store keeps profile A |
| SM-44 | Store with profile A; export from profile A | Merge | No extra prompt |
| SM-45 | Export with a missing or invalid `profile_id` | Normal import; then recovery import | Refused; the recovery import asks for the mixed-profile confirmation |

## H. Non-goals for M1

Timers, pause/resume, any time data (tracked, manual or estimated) · execution parameters, values, measurements, quantities · fixed-calendar recurrence ("every Monday"), weekday selection, time-of-day anchors · per-period targets other than the daily target · streaks, past-day compliance, scoring, analytics · projects, areas, goals · notifications and reminders (pending the M0 trial) · widgets and lock-screen actions · Share-sheet capture and inbox · inventory, workouts · calendar integration · AI features and AI exports · accounts, authentication, synchronisation, backend, multiple users · bulk add, templates, import from other apps · manual ordering of tasks · permanently deleting tasks (archive only) · automatic or scheduled backups · web or desktop clients.
