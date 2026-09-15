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

## Recurring tasks

Open questions:

- If a task is completed early, should next due date always move from the early completion date?
- Should some tasks instead preserve an ideal cadence while only recording early completion?
- Should recurrence support a grace window such as `due between day 12 and day 16`?

## Time tracking

- Pomodoro mode.
- Continue/restart recent activity quickly.
- Show running timer prominently on mobile.
- Detect overlapping intervals and help resolve them.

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

- Native vs cross-platform mobile stack.
- Local-first vs server-first synchronization model.
- Offline support requirements.
- Database choice.
- Backend technology.
- Authentication model.
- Notification scheduling strategy.
- Search implementation.
- How generic task parameters should be stored while preserving queryability and type safety.
