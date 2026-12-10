# MVP Scope — Working Draft

This is a working hypothesis, not a final commitment.

> **Update (2026-12-10):** the MVP is delivered in phases. The first slice is [v0](V0-SCOPE.md); the rest is planned in the [roadmap](ROADMAP.md).

## MVP goal

Prove that LifeOps can become a fast daily tool for repeatedly starting/finishing activities, recording useful data, and producing meaningful personal time/project history without becoming cumbersome to use.

## Strong MVP candidates

### 1. Task catalog

- Create/edit/archive task.
- Assign task to project/area.
- Task name and search keywords/aliases.
- Favorite / quick-task flag.

### 2. Fast task search and launch

- Search by name/keywords.
- Typo-tolerant matching.
- Results appear after a small number of characters.
- Rank by relevance plus recent/frequent use.
- Favorites / recent tasks shortcut.

### 3. Simple completion task

- Mark complete.
- Completion timestamp.
- History.

### 4. Time-tracked task

- Start.
- Pause/resume.
- Stop.
- Session history.
- Manual actual start/end entry for simple tasks.
- Optional default duration when no actual time was recorded.
- Explicit time-source classification.

### 5. Configurable execution parameters

Start with a small set:

- string;
- number;
- boolean.

Each field supports required/optional status.

Example: `Watch a movie` + `Movie title`.

### 6. Recurring interval task

- Recurrence from actual completion.
- Next due date.
- Upcoming list.
- Basic reminder support.

### 7. Projects/areas and time aggregation

- Assign tasks to project.
- Aggregate recorded time.
- Minimum time goal for day/week/month.
- Simple progress view.

### 8. Basic daily analytics

- Time by task/project.
- Actual vs manual vs estimated time.
- Daily accounted-time coverage.

## Possible MVP+ candidates

These may enter the first usable release if they fit naturally without delaying the core interaction loop:

- numeric measurement task;
- grouped measurement session;
- simple cumulative quantity task;
- structured text export for external AI analysis.

## Likely post-MVP

Unless later prioritization changes, defer these until the core daily flow is proven:

- advanced workout builder;
- full inventory forecasting;
- promotion/price-aware shopping optimization;
- expiration/batch management;
- direct LLM API integrations;
- MCP integration;
- Google Calendar two-way sync;
- web/desktop clients;
- complex charts;
- generic low-code workflow/task designer;
- team/organization/SaaS features.

## Important validation questions

Before implementation scope is frozen, validate:

1. How many taps should it take to start a common task?
2. Is search the main launcher or are favorites/recent tasks more important?
3. Which task types are actually used daily?
4. Which information is worth entering every time versus too annoying to maintain?
5. How much manual logging is realistic before the app itself becomes work?
6. Which analytics genuinely change behavior or decisions?
7. Whether the personal capture/inbox belongs in LifeOps at all.
8. Whether inventory belongs in the same application or should become another bounded module/app later.

## MVP principle

The first release should optimize for **speed of repeated daily use**, not for maximum feature coverage.
