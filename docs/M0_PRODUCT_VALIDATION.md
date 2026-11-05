# M0 — Product Validation

> **PROPOSAL — not approved.** This document proposes a short validation phase before M1 implementation. It does not modify `DECISIONS.md`, `MVP.md` or any accepted decision (D-001 – D-012), and it does not select a mobile technology.
> Companion document: [`M1_FUNCTIONAL_SPEC.md`](M1_FUNCTIONAL_SPEC.md).

## Decision summary

**Confirmed product-owner constraints**

- M1 focuses on everyday tasks, recurring chores and completion history. Time tracking is not the primary feature.
- Fast discovery and launch (Today, Favorites, Recents, Search) are central to LifeOps.
- The .NET backend comes only after daily usefulness is validated. M1 has no server dependency.
- The mobile technology is undecided. It is chosen only after the spike below, and this document does not choose it.

**Needs product-owner approval**

| # | Proposal | Reason |
|---|---|---|
| M0-1 | Read D-012 as allowing throwaway prototypes and **one time-boxed technical spike** during M0 (no production code). D-012 is accepted, so this is an explicit revision. It is recorded in `DECISIONS.md` only after approval. | Tap cost, logging burden and platform fit cannot be answered by documents. |
| M0-2 | Test **one** candidate first, with a **minimal feasibility harness** (not an application): an installable web app on Android, built with minimal dependencies and no framework choice implied. Evaluate a second candidate **only if the first fails a gate** (§6). The final technology decision stays open. | Cheapest way to find out whether the hard requirements are met. UX questions are answered by the separate prototype (§5), so nothing is built twice. |
| M0-3 | Ratify the pass/fail thresholds in §6 and §7 **before** any testing. | Avoids choosing thresholds after seeing results. |

**Still open (not blocking M0 start):** whether M1 is Android-only or must also support iOS; whether a daily digest notification is needed (decided from the live trial, §7.3).

## 1. What M0 must answer

| # | Question | Evidence |
|---|---|---|
| V-1 | Which tasks does the owner really have? Do they fit one-off, daily, interval and as-needed without workarounds? | Catalog (§3), baseline log (§4) |
| V-2 | Which launch path carries the daily load: Today, Favorites, Recents, Search or catalog browsing? | Live trial event log (§7.3) |
| V-3 | What interaction cost is acceptable? | Scripted scenarios (§7.1) |
| V-4 | Do the four task kinds (one-off, daily, interval, as-needed) match real life? Is an undated one-off easy to find right after creation? Is "postpone" understood as *hide* or as *change the due date*? | Scenarios S-5, S-7 |
| V-5 | What does the owner actually record, and what becomes burdensome? | Baseline log, live trial |
| V-6 | Is a Today screen without notifications sustainable? | Live trial |
| V-7 | Are Undo and correction flows enough? Is the export/restore round trip understood and trusted? | Scenarios S-8 – S-10 (prototype); export/erase/restore on the harness (§6) |
| V-8 | Does the technology meet the hard requirements on the owner's Android phone? | Spike (§6) |

**Limits.** The owner is the only participant and also the designer, so results are indicative. Thresholds are fixed before testing. Examples marked *illustrative* are not evidence about the owner's behaviour.

## 2. Plan (3 calendar weeks maximum)

1. **Catalog + baseline log** (days 1–7; the baseline runs passively).
2. **UX prototype + scripted scenarios** (days 2–8). Answers UX questions only (§5).
3. **Technology feasibility harness** (days 3–8): one candidate, 2 working days, then a second only if a gate fails. Answers persistence, offline and export/import questions only (§6).
4. **Live trial** (5 consecutive days, days 9–14) using the **prototype** with the real catalog.
5. **Review** (days 15–17): write a short `docs/M0_REPORT.md` and decide the exit items in §8.

The prototype and the harness have separate jobs and neither re-implements the other: the prototype has no durability, offline or export obligations, and the harness has no product screens. If the evidence is incomplete after 3 weeks, decide with what exists and record the gap. Prototype and harness code is throwaway. It is promoted to production only by an explicit decision.

## 3. Real task catalog (15–25 tasks)

Write down the tasks the owner really wants LifeOps to handle, in the owner's own words, including a few that probably do not fit. Take 30–60 minutes and do not tidy up.

Columns: `#`, task name, kind, parameters (interval or daily target), how it is tracked now, times done in the last 30 days (a number or "unknown"), needs a timer / a value / a time of day / steps (for future scope), note wanted on completion, acceptable workaround.

**Classification**

1. Done once, then finished → `one_off` (with or without due date).
2. Should happen every day, N times → `daily` with target N.
3. Should recur a fixed span after the last time it was *actually done* → `interval` (n days / weeks / months).
4. Done whenever it happens, no due logic, worth logging or launching fast → `as_needed`.
5. Needs a fixed calendar slot, a time of day, a quantity, a timer or steps → **does not fit M1**. Record the reason and any workaround.

**Quotas (soft):** at least 4 interval chores, 3 daily tasks (one with a target above 1), 3 open one-offs (including undated ones), 2 as-needed tasks, 2 tasks that do not fit.

**Repo-sourced candidates** (phrases already in `REQUIREMENTS.md`; *illustrative classification, verify against reality*)

| Phrase | Illustrative kind | Open point |
|---|---|---|
| took pills after lunch (§1.1) | `daily`, target 1 | no time-of-day anchor in M1 |
| brushed teeth (§1.1) | `daily`, target 1 or 2 | owner decides the target |
| change bed linen, at least every 2 weeks (§1.1–1.2) | `interval` 2 weeks | — |
| clean toilet/bathroom, vacuum | `interval`, n unknown | — |
| replace toothbrush every 3 months | `interval` 3 months | month arithmetic |
| shave neck / trim nails at least weekly; haircut every 2 weeks | `interval` | "at least" treated like "every" |
| Watch a movie (§2) | `as_needed` | timer and title are deferred |
| 45 pushups per day (§3) | not M1-native | is "daily target 3" an acceptable workaround? |
| weight twice per week, sleep (§4) | not M1 | values and schedules are deferred |

**Catalog pass criteria**

- ≥ 80% of tasks fit an M1 kind without a workaround.
- < 40% need a deferred capability (timer, value, steps) to be useful at all. If not, the report says so and the scope is revisited.
- A typical day shows ≤ 15 items on Today. Above that, grouping is discussed.
- Entering the whole catalog in the prototype is timed. If it takes more than 15 minutes for 20 tasks, bulk add enters the M1 backlog.

## 4. Baseline log (7 days)

Use the simplest tool available (notes app or spreadsheet). For every catalog task actually done, write the date, approximate time and task name. At the end of each day add: things I did but did not log; things I forgot that a reminder would have caught; effort 1–5 (1 = effortless).

Output: real completions per day, the unlogged share, real frequencies for the catalog, and a script to replay in the prototype.

## 5. Prototype

Purpose: answer **UX questions only** (tap counts, layout, wording, mistakes). Grayscale, system font, real phone viewport, touch targets ≥ 48 dp, seeded with the owner's catalog. It is a throwaway coded UI. For the live trial it keeps its state between sessions in whatever simple local storage is easiest; losing that data is acceptable, and the prototype is **not** evidence about durability, offline behaviour, export or import (those belong to the harness, §6).

**Developer controls (hidden menu):** set "today", reset data, show a tap counter. A throwaway local event log records `{time, screen, element, action, launch_path}`, where `launch_path` is one of today, favorites, recents, search, catalog.

| Screen | Contents | States to include |
|---|---|---|
| **Today** | Sections: Overdue, Today, Quick (Favorites + Recents), Anytime, Upcoming, Done today; footer "Snoozed (n)"; search entry; "+" button. Each row has a leading **Complete control**, status text, and a "⋯" menu; the row body opens details. | first run; nothing due; all done; more than 10 overdue (collapsed); only as-needed tasks; day rollover; save failure banner |
| **Tasks + search** | All active tasks with filters (Open / Done / Snoozed / Archived); search with a final "Create '…'" row; empty query shows Recents | no tasks; no results |
| **Quick create** (sheet) | Name; When = Once / Daily / Repeats / As needed; for Once: due None / Today / Tomorrow / Pick; star | empty name; duplicate-name warning; draft kept if dismissed |
| **Task details / edit** | Status, Complete, Snooze, Add completion, Edit, Archive, last 5 completions with delete; edit form shows the recomputed next due date | never completed; one-off done; archived; snoozed |
| **Snooze** (sheet) | Tomorrow / In 3 days / Next week / Pick date ("Skip today" for daily) | past date not selectable |
| **Add or edit completion** (sheet) | Date (no future), optional time, note, change task, delete | future date error |
| **History** | Day-grouped list, filter by task, "Show deleted" | empty |
| **Undo snackbar** | Undo (+ Note for completions), 8 s, replaced by the next action | — |
| **Data** (stub) | Export / Import / "Last exported" | — |

**Variants to compare**

| ID | A | B |
|---|---|---|
| X-1 | Complete = leading control; body opens details | Complete = row body; details via "⋯" |
| X-2 | Completed rows stay in place until the screen is re-entered | Completed rows move to Done immediately |
| X-3 | Quick section directly under Today | Quick section below Anytime |
| X-4 | Undo window 5 s | 8 s |

## 6. Technology feasibility harness

Purpose: find out whether a candidate can meet the hard **persistence, offline and export/import** requirements of M1 on the owner's Android phone. It is a minimal harness, not an application, and it does not test UX. **No technology is selected here.**

**First candidate:** an installable web app on Android with minimal dependencies (plain or lightly-structured code, so that no framework is implied). It is the cheapest candidate to build and the fastest to falsify.

**Second candidate:** only if the first fails a gate. The owner picks exactly one from this pool, guided by the failure: web UI in a native shell, Flutter, .NET MAUI, native Android. If both fail, stop and reassess the requirements instead of adding a third.

**Harness scope (same for any candidate).** One bare screen, no product design and no reuse of prototype screens:

- a "Seed" action that stores 200 tasks and 5,000 executions;
- an "Add completion" action that stores one execution;
- a plain list of the 20 latest executions, the stored counts and the duration of the last operation;
- "Export", "Import" and "Erase" actions, with the integrity digest and check from `M1_FUNCTIONAL_SPEC.md` §F.4 (canonical JSON, SHA-256);
- headless unit tests of two pure functions: interval arithmetic with month clamping, and the local-date computation for the fixtures in `M1_FUNCTIONAL_SPEC.md` §G.

Not in the harness: Today, Favorites, Search, Undo, task creation, snooze, history or any styling. Search latency (SE-6) and history rendering (HI-2) are verified later as M1 acceptance criteria. No server. Time box: 2 working days per candidate, then discard the code.

**Gates (all must pass; measured on the owner's real phone)**

| ID | Gate | Method | Threshold |
|---|---|---|---|
| G-1 | Durability | 30 trials: tap "Add completion", force-stop within 200 ms, restart | stored count matches the expected count: 0 lost, 0 corrupt |
| G-2 | Offline | Airplane mode: add, export, import, restart (after install or first load) | everything works |
| G-3 | Export/import round trip | 5,000 executions: export, erase, restore, export again; then change one character of the file and import it | no differences after restore; each step ≤ 5 s; the edited file is **refused** by the integrity check |
| G-4 | Cold start | 10 runs from force-stopped with 200 tasks and 5,000 executions stored: time until the 20 latest executions are drawn | p95 ≤ 3 s |
| G-5 | Data survival | Update the app over an existing install; record whether the platform may evict data without user action | data intact; if eviction is possible and cannot be prevented, the candidate fails unless the owner explicitly accepts the risk |
| G-6 | Export leaves the app | Taps from the harness screen to a file saved or shared outside app-private storage | ≤ 3 taps |
| G-7 | Time zones | The headless date tests for the fixtures in `M1_FUNCTIONAL_SPEC.md` §G (DST changes, Auckland) | all pass |

**Record only (no pass/fail):** whether a local notification scheduled 2 and 30 minutes ahead fires with the app closed; hours needed to build the harness; whether the owner can run export, erase and restore unaided and finds the exported file trustworthy; whether a JSON sample shaped like an ASP.NET Core DTO (UUIDs, UTC instants, dates) parses without custom code; framework version and release cadence.

**Decision rule.** A candidate that passes every gate is *acceptable*. Whether to adopt it is the owner's decision, recorded after M0. A candidate that fails a gate is not adopted unless the owner explicitly accepts the failure.

## 7. Validation protocol

### 7.1 Scripted scenarios

Counting: a *tap* is any touch action from Today already open to the confirmed result. Keystrokes are counted separately. Time is measured from the first touch to the visible result (median of 10 runs). Use the owner's catalog, and use "set today" where needed.

| ID | Scenario | Pass |
|---|---|---|
| S-1 | Complete a due chore from Today | 1 tap, ≤ 2 s |
| S-2 | Complete a favorite from Quick | 1 tap, ≤ 2.5 s |
| S-3 | Search and complete (3 characters) | ≤ 2 taps + ≤ 4 keystrokes, ≤ 8 s |
| S-4 | Search with no match, create from the result row | ≤ 4 taps + name typing |
| S-5 | Quick-create an **undated one-off**, then locate it | ≤ 4 taps + name typing; the owner finds it on Today without searching or scrolling more than a screen, in ≤ 3 s |
| S-6 | Quick-create an interval chore ("every 3 weeks") | ≤ 6 taps + name typing, ≤ 25 s |
| S-7 | Snooze to tomorrow | ≤ 3 taps, ≤ 5 s; the owner correctly states the due date did not change |
| S-8 | Undo an accidental completion | 1 tap, 10 of 10 |
| S-9 | Record "I did it yesterday" | ≤ 4 taps, ≤ 10 s |
| S-10 | Fix a completion recorded with the wrong date | ≤ 5 taps, ≤ 15 s; the due date visibly updates |
| S-11 | Set today +5 days and open Today | the owner states the overdue count and the most overdue item within 10 s, 3 of 3 trials, with no confusion about "missed" |
| S-12 | Rapid run: 30 prompted completions in 3 minutes | ≤ 1 accidental completion |

Durability after a kill (harness gate G-1) and draft recovery (M1 acceptance CR-4) are not prototype scenarios.

### 7.2 Mistakes to provoke
Complete the wrong row and time the correction (Undo, then History). Choose "Postpone" and ask what happened to the due date. Complete rows quickly while the list is re-sorting (variant X-2 B).

### 7.3 Live trial (5 consecutive days)

Use the **prototype** with the real catalog (§5). At the end of each day answer: completions not recorded; effort 1–5; one moment something could not be done.

| ID | Measure | Pass |
|---|---|---|
| L-1 | Days used | ≥ 4 of 5 |
| L-2 | Unrecorded completions (end-of-day self-check) | ≤ 10% |
| L-3 | Median effort rating | ≤ 2 of 5 |
| L-4 | Tasks missed because the app was not opened | recorded; ≥ 3 in 5 days means a daily digest is proposed for M1 |
| L-5 | Missing workflows | listed; any that blocked a completion is a candidate blocker |

**Launch-path rules (ratify before the trial)**

- If Today's sections account for ≥ 60% of completions, the Today-first layout stands.
- If Favorites account for ≥ 15% of completions of tasks not on Today at that moment, Favorites stay on the home screen. If Favorites ≥ 10% and Recents < 5%, Recents move to the empty-search state only.
- If Search accounts for ≥ 25% of completions, Search is one tap from every screen and typo-tolerant matching joins the first M1 milestone.

## 8. Exit criteria

**Decide before M1 implementation starts**

1. The client technology, recorded by the owner using the harness gate results (§6), and whether M1 is Android-only.
2. Approval, rejection or change of each proposal in the decision summary of `M1_FUNCTIONAL_SPEC.md`.
3. Home layout: Quick placement (X-3), Complete control (X-1), whether completed rows stay in place (X-2).
4. Whether a minimal daily digest joins M1 (L-4).
5. The approvals M0-1 to M0-3 above, recorded in `DECISIONS.md` by the owner.

**May stay open at M1 start:** day-boundary hour beyond the default; rename display policy; ordering within sections; bulk add; the quantity-task workaround (pushups); backend technology, authentication and synchronisation; every deferred item in the M1 non-goals.

**Checklist:** catalog (15–25 rows) · 7-day baseline · prototype scenario results with raw numbers · harness report for one candidate (two at most) · live-trial results · `docs/M0_REPORT.md` · each exit item above decided or explicitly deferred.
