# Idea Backlog and Open Questions

This file contains ideas that are useful but not yet fully specified or accepted as MVP requirements.

## Task discovery

- Favorites / Quick Tasks section.
- Frequently used tasks.
- Recently used tasks.
- Search ranking combining text relevance, frequency, and recency.
- Fuzzy matching for typos.
- Search after roughly 3 characters.
- Task aliases/keywords.

Open question: should favorites be manually pinned, automatically suggested, or both?
→ **Resolved (D-024):** both, in separate sections. Favorites are pinned manually; Recent/frequent is derived automatically.

## Recurring tasks

Open questions:

- If a task is completed early, should next due date always move from the early completion date?
- Should some tasks instead preserve an ideal cadence while only recording early completion?
- Should recurrence support a grace window such as `due between day 12 and day 16`?

→ **MVP answer (D-020):** the next due date always moves from the actual completion. Ideal cadence and grace windows are deferred; the model reserves `recurrence.mode` for them.

## Time tracking

- Pomodoro mode.
- Continue/restart recent activity quickly.
- Show running timer prominently on mobile.
- Detect overlapping intervals and help resolve them.

### Activity-gap reconstruction / periodic check-ins

When no activity with an active timer is running for a configurable period, LifeOps may periodically prompt the user to reconstruct the recent gap instead of letting untracked time disappear.

Example: after 20–30 minutes without an active session, ask what the user was doing during the recent interval. The primary interaction should be very low-friction and voice-friendly, so the user can quickly dictate something such as `made coffee, answered two messages, and cleaned the kitchen` rather than manually creating several records immediately.

Potential behavior:

- configurable prompt interval or inactivity threshold, for example 10–30 minutes;
- voice input as the preferred quick-capture path, with text input as a fallback;
- allow one response to describe one activity or several small activities;
- map reconstructed activities to existing task/activity definitions where practical, or allow lightweight ad-hoc entries when forcing a catalog match would add friction;
- let the user review/correct inferred activities and durations before saving;
- store reconstructed time as manually reported/reconstructed actual time, never as timer-tracked time;
- preserve uncertainty when exact start/end times are not known rather than inventing false precision;
- support skip/snooze, quiet hours, and disabling the feature to avoid notification fatigue;
- avoid prompting while another activity is actively being tracked.

The purpose is memory assistance and better time coverage, not constant surveillance or a productivity score. The feature should remain optional and should not make LifeOps itself feel like work.

Open questions:

- What inactivity threshold provides useful recall without becoming annoying?
- Should prompts reconstruct a fixed look-back window or the entire gap since the last known activity?
- How should a dictated response containing several activities be split and timed?
- When should an activity be linked to an existing definition versus stored as an ad-hoc reconstructed entry?
- How should uncertain or overlapping reconstructed intervals affect daily time-coverage analytics?
- Is speech-to-text handled by the client/platform first, with more advanced parsing added only if real usage justifies it?

Possible implementation path:

1. First version: after an untracked gap, ask a simple question such as `The last tracked activity ended 27 minutes ago. What were you doing after that?`; capture voice or text and save one reconstructed entry after confirmation.
2. Next version: let the user dictate rough timing such as `about 10 minutes cooking, then around 15 minutes answering messages`; split this into several proposed executions and let the user review them before saving.
3. Later, if real usage justifies it, use AI/NLP to identify activities, infer rough durations, and suggest links to existing task/activity definitions. AI remains an interaction aid, not the source of truth.

Time analytics should expose data quality rather than flattening all durations into one number. A daily summary could separately show, for example:

- `4h 20m` timer-tracked actual time;
- `2h 10m` manually entered or reconstructed actual time;
- `35m` estimated/default time.

This breakdown should support the daily time-coverage metric and make it clear how much of the day is directly observed versus reconstructed or estimated.

## Daily time coverage

- Percentage of the day accounted for by known activities.
- Separate confidence/quality indicator based on actual vs estimated entries.
- Possible goal to increase time coverage over time without treating it as a productivity score.

## Projects and areas

- Daily/weekly/monthly minimum time targets.
- Forecast whether current pace will meet weekly/monthly goal.
- Area-level targets in addition to project-level targets.
- Avoid double-counting when hierarchy aggregates time.

## Measurements

- Charts and trends.
- Moving averages.
- Comparison with previous period.
- Grouped measurement sessions.
- Optional notes/photos associated with a measurement.

## Workouts

- One-exercise-at-a-time mode.
- Compact routine mode.
- Reuse previous values.
- Fixed preset target values.
- Manual values required each time.
- Prechecked vs explicit-completion mode.
- Rest timers between sets/exercises.
- Progress charts by exercise.

## Inventory and shopping

- Estimate depletion date from historical consumption.
- Target stock/reserve level.
- Shopping list generated from predicted depletion.
- Promotion-aware bulk buying for non-perishable items.
- Optional price history.
- Barcode scanning.
- Photo recognition / OCR for product details as a future enhancement.
- Expiration warnings.
- FEFO suggestion (use items with earliest expiration first) for expiring products.
- Approximate remaining amount when exact measurement is inconvenient.

## Personal inbox / capture

Potentially separate companion app.

Ideas:

- Android/iOS Share target.
- Text, URL, image/photo capture.
- Automatic timestamp and source app where available.
- Tags and categories.
- Full-text search.
- Convert captured item into a task/note/reference.
- Link captured item to area/project/task.
- Daily/weekly inbox processing flow.
- AI-assisted tagging/summarization later.

Open question: keep this in LifeOps or extract into its own focused app?

## AI

- Structured text export first.
- Optional API integration later.
- MCP-style integration later.
- Provider abstraction.
- User-selectable scope of data sent to AI.
- Reusable prompt templates for weekly review, time analysis, habit analysis, and project review.

## Calendar

- Google Calendar integration is possible.
- Need to decide whether LifeOps events/tasks sync one-way or two-way.
- Need clear distinction between scheduled intention and recorded actual activity.

## Future clients

- Web dashboard for analytics/configuration.
- Desktop client if a real use case appears.

## Architecture questions to decide later

→ **Resolved on 2026-12-10** for v0–v2 in D-015 – D-033 (client stack, local-first storage, backend, auth, notifications path, search, hosting). Parameter storage is sketched in [DOMAIN-MODEL.md](DOMAIN-MODEL.md) and will be finalized in v1.

- Native vs cross-platform mobile stack.
- Local-first vs server-first synchronization model.
- Offline support requirements.
- Database choice.
- Backend technology.
- Authentication model.
- Notification scheduling strategy.
- Search implementation.
- How generic task parameters should be stored while preserving queryability and type safety.
