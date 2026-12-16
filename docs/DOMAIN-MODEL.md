# Domain Model

This document defines the core entities, their invariants and the rules derived from them. It covers v0 fully and sketches what v1/v2 add, so that the v0 storage shape does not have to change later.

Decisions referenced: [DECISIONS.md](DECISIONS.md) (D-005, D-006, D-016 – D-023).

## Conventions

Every persisted record has these fields (D-016):

| Field | Type | Notes |
|---|---|---|
| `id` | UUIDv7 string | Generated on the client. Time-ordered, safe for later sync. |
| `userId` | string | `"local"` in v0. Real user id from v1. |
| `createdAt` | ISO-8601 UTC instant | |
| `updatedAt` | ISO-8601 UTC instant | Updated on every change. Used for sync in v1. |
| `deletedAt` | ISO-8601 UTC instant \| null | Soft delete. Deleted records are hidden but kept for sync. |

- All instants are stored in UTC. Day boundaries are computed in the user's time zone (`Settings.timeZone`).
- Durations are stored in whole seconds.

## Overview

```
Area 0..1 ──< Project 0..1 ──< Task ──< Execution ──< Segment
   ▲                            │
   └──────── 0..1 (no project) ─┘
```

## Area

A long-lived life direction, for example *Health*, *German*, *Job search*.

| Field | Type | Notes |
|---|---|---|
| `name` | string | Required, unique per user (case-insensitive) among non-deleted areas. |
| `archivedAt` | instant \| null | |

*Introduced in the UI in v1. Exists in the schema from v0.*

## Project

| Field | Type | Notes |
|---|---|---|
| `name` | string | Required. |
| `areaId` | id \| null | |
| `timeGoals` | `TimeGoal[]` | See below. |
| `archivedAt` | instant \| null | |

`TimeGoal = { period: "day" | "week" | "month", minimumSeconds: number }`, at most one goal per period.

*Introduced in the UI in v1. Exists in the schema from v0.*

## Task (task definition)

A reusable definition (D-005). It holds no execution data.

| Field | Type | v0 | Notes |
|---|---|---|---|
| `title` | string | ✅ | Required. |
| `aliases` | string[] | ✅ | Extra search keywords. |
| `defaultMode` | `"check"` \| `"timer"` | ✅ | What a single tap does (D-017, D-024). |
| `defaultDurationSeconds` | number \| null | ✅ | Estimate used when checked off without time (D-022). |
| `isFavorite` | boolean | ✅ | Manually pinned (D-024). |
| `projectId` | id \| null | schema | |
| `areaId` | id \| null | schema | |
| `recurrence` | `Recurrence` \| null | schema | v1. |
| `parameters` | `ParameterDefinition[]` | schema | v1. |
| `archivedAt` | instant \| null | ✅ | |

**Invariants**

- At most one of `projectId` and `areaId` is set (D-021). When a task has a project, its area comes from the project.
- A task with executions can only be archived, not deleted. A task without executions may be (soft) deleted.
- Archived tasks are excluded from search, favorites and recent lists, but their history remains visible.

### Recurrence (v1)

```
Recurrence = {
  mode: "fromCompletion",      // reserved for "fixedCadence" later (D-020)
  intervalDays: number,        // > 0
  horizonDays: number | null   // show as upcoming N days before due; null = user default
}
```

- `nextDueDate = localDate(lastCompletedExecution.completedAt) + intervalDays`.
- With no completion yet, the task is due immediately.
- Status on a given local date `d`: `overdue` if `d > nextDueDate`, `due` if `d == nextDueDate`, `upcoming` if `nextDueDate - d <= horizonDays`, otherwise `scheduled`.

### ParameterDefinition (v1)

```
ParameterDefinition = {
  key: string,                 // stable, unique within the task
  label: string,
  type: "string" | "number" | "boolean",   // date/time, duration, choice, measurement later
  required: boolean,
  defaultValue: string | number | boolean | null,
  unit: string | null
}
```

Values are stored on the execution as `parameterValues: Record<key, value>`. A removed parameter keeps its old values in history.

## Execution

One concrete occurrence of a task (D-005), whether it was timed, checked off, or entered manually.

| Field | Type | Notes |
|---|---|---|
| `taskId` | id | Required. |
| `status` | `"running"` \| `"paused"` \| `"completed"` | |
| `segments` | `Segment[]` | Ordered by `start`. Empty for a pure check-off. |
| `completedAt` | instant \| null | Set when status becomes `completed`. |
| `estimatedSeconds` | number \| null | Snapshot of the task's `defaultDurationSeconds`, taken only for a check-off without segments. |
| `parameterValues` | object | `{}` in v0. |
| `note` | string \| null | |

### Segment

| Field | Type | Notes |
|---|---|---|
| `start` | instant | |
| `end` | instant \| null | `null` only for the last segment of a `running` execution. |
| `source` | `"timer"` \| `"manual"` \| `"reconstructed"` | D-006. |

### State machine

```
            start                 pause                 stop
  (none) ─────────► running ◄─────────────► paused ─────────► completed
                       │        resume                          ▲
                       └────────────────── stop ────────────────┘

  check-off:    (none) ─────────────────────────────────────────► completed
  manual entry: (none) ─────────────────────────────────────────► completed
```

- **start** creates an execution with one open `timer` segment.
- **pause** closes the open segment. **resume** opens a new `timer` segment.
- **stop** closes the open segment (if any) and sets `completedAt` to the **end of the last segment**: the moment the activity actually stopped. Stopping a paused execution therefore completes it at the pause time, not when Stop was pressed.
- A segment that would have zero length (pause/stop in the same millisecond as start) is dropped instead of stored.
- **discard** of an open execution soft-deletes it (for accidental starts).
- **check-off** creates a completed execution with no segments and `estimatedSeconds` snapshotted from the task. It is allowed while a timer runs, because it creates no interval.
- **manual entry** creates a completed execution with one `manual` segment.
- **edit** of a segment's start or end sets that segment's `source` to `manual` (D-023); an edit that changes nothing keeps the source. Segments stay sorted by start, and a completed execution's `completedAt` follows the end of its last segment. The open segment of a running execution cannot be edited.
- Manual and edited intervals must satisfy `end > start` and `end ≤ now`.

### Invariants

1. At most one execution per user is `running` or `paused` (D-019).
2. Segments of one execution do not overlap, and every `end > start`.
3. Only the last segment of a `running` execution may have `end = null`. A `paused` or `completed` execution has no open segment.
4. `estimatedSeconds` is set only when `segments` is empty. Estimated time never coexists with recorded time on the same execution (D-006).
5. Overlap **between** executions (from manual edits) is allowed with a warning (D-023).

## Time accounting rules

These rules feed history totals in v0 and analytics later.

- **Recorded time** of an execution is the sum of its closed segments, plus `now - start` for an open running segment.
- **Time by source** for a period groups segment time by `source`, plus `estimated` for `estimatedSeconds`.
- **Day attribution:** segments are split at local midnight and each part counts toward its own day. A check-off's estimate counts toward the local day of `completedAt`.
- **Day totals** use the union of all recorded intervals of the day so that overlapping executions are not double-counted. If intervals with different sources overlap, the more precise source wins: `timer` > `manual` > `reconstructed`. Estimates have no interval and are added separately.
- **Roll-up** (v1): time goes task → project → area along a single chain (D-021).
- **History feed:** an execution is listed under the local day of its first segment's start, or of `completedAt` for a check-off. Day totals still use the attribution rules above, so an entry crossing midnight is listed once but counted in both days; a day reached only by such time still appears in the feed, with its total and no entries.

## Search ranking

Inputs: query `q`, all non-archived tasks, execution history.

- Matching: fuzzy match of `q` against `title` and `aliases`, accent- and case-insensitive (`ß` → `ss`). Results start at 2 characters (tunable).
- `textRelevance` (0..1): exact match = 1. Otherwise every query word must match a candidate word, scored exact word 1 > word prefix 0.85 > substring 0.7 > typo 0.55 (−0.1 per extra edit). Typos are edit distance with adjacent swaps, compared against the whole word and against its prefix of the same length (so a typo while still typing matches). Allowed edits: 0 below 4 characters, 1 below 8, otherwise 2. The word average is scaled by 0.95; a candidate that starts with the whole query scores at least 0.9.
- An alias match counts × 0.95, so the title wins a tie with an alias.
- `score = textRelevance × (1 + w_f × frequency30d + w_r × recency)`, where
  - `frequency30d` = completed executions in the last 30 days, normalized to 0..1 across tasks;
  - `recency` = `exp(-daysSinceLastUse / 7)`.
- Weights `w_f` and `w_r` start at 0.5 and are tuned with real usage. The function is pure and unit-tested.
- Equal scores are ordered by title, then id, so results are stable.
- **Recent / frequent** on the home screen: top tasks by `frequency30d + recency`, excluding favorites, archived and never-used tasks.

The implementation lives in `packages/domain` (pure TypeScript, no framework dependencies; time and ids are injected through `DomainContext`).

## Settings

| Field | Type | Notes |
|---|---|---|
| `locale` | `"en"` \| `"de"` | Default from the browser, fallback `en`. |
| `timeZone` | IANA zone | Default from the device. |
| `defaultHorizonDays` | number | For upcoming recurring tasks (v1). Default 3. |
| `onboardingCompleted` | boolean | First-run choice: empty or demo data. |

## Export format (v0)

One JSON document:

```json
{
  "format": "lifeops-export",
  "version": 1,
  "exportedAt": "2026-12-10T12:00:00Z",
  "data": {
    "areas": [], "projects": [], "tasks": [], "executions": [], "settings": {}
  }
}
```

Soft-deleted records are included. Import into a non-empty database asks whether to **replace** or **merge**. Merge resolves conflicts by `id` and keeps the higher `updatedAt` (ties keep the device's version; a newer soft delete wins over an older live record). Settings belong to the device: merge keeps the current settings and only takes the imported ones when the device has none.

Import validates every record and fails with the path of the first invalid field (e.g. `tasks[3].title`); files from a newer export version are refused.

Demo data (first run or Settings) uses ids starting with `demo-`, so it can be removed later without touching the user's own records; removal also drops user entries recorded on demo tasks. "Erase all data" deletes every record but keeps the device settings.

First run: until `Settings.onboardingCompleted` is true, a user without data sees the welcome page (start empty or load demo data). Users who already have data are never sent there.

On the device, data lives in IndexedDB (Dexie) behind the repository ports in `packages/domain/src/ports.ts`. Ids are UUIDv7. The UI language is stored in `Settings.locale` once the user chooses one; until then it follows the browser.

## Future entities (outline only)

- **Reconstructed segment with uncertainty (v2):** a `reconstructed` segment may carry `approximate: true` plus a window `[windowStart, windowEnd]` with a `durationSeconds` shorter than the window, so that no false precision is invented (D-006, D-013).
- **GapCheckIn (v2):** prompt time, gap window, transcript, proposed executions, confirmation status.
- **Measurement, MeasurementSession, Workout, Inventory, CaptureItem:** not designed yet; see REQUIREMENTS §4, §5, §9, §10.
