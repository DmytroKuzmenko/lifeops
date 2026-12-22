# Product and Architecture Decisions

This file records decisions that are currently accepted strongly enough to guide design. Items can be revised later, but changes should be explicit rather than silently drifting.

## D-001 — Mobile-first

The primary client is mobile because most interactions happen at the moment an activity starts, ends, or needs to be recorded.

Implication: frequent actions must be optimized for very low interaction cost.

## D-002 — Multi-user-ready, not SaaS-first

The first real user is the project owner, but data should be owned by a user/account so the system can support more users later.

Do not overbuild billing, organizations, teams, admin portals, or other SaaS machinery in the first phase.

## D-003 — Connected domains instead of isolated modules

Tasks, routines, time tracking, measurements, reminders, projects, and analytics should share a coherent model where useful.

Example: one task can have a schedule, notification, timer, per-execution parameters, project attribution, and analytics.

## D-004 — Extensible task model, no low-code builder in v1

Use understandable built-in task/routine behaviors, while keeping the domain model extensible through task parameters and future task types.

Avoid building a visual workflow engine or generic low-code form system before real needs justify it.

## D-005 — Execution/session data is separate from task definition

Reusable task definitions must be separate from concrete executions.

Example:

- task: `Watch a movie`;
- execution: title `Arrival`, start/end timestamps, duration, notes.

This principle also applies to workouts, measurements, and other session-based data.

## D-006 — Time source must remain explicit

Analytics must distinguish at least:

- timer-tracked actual time;
- manually entered actual time;
- reconstructed/recalled actual time;
- estimated/default time.

Reconstructed time is based on the user's retrospective report when a timer was not running. It is still useful factual history, but it has lower temporal precision than timer-tracked data and must remain identifiable as such.

Estimated/default time must never masquerade as actual observed or reported time. When exact start/end timestamps are unknown, the system should preserve uncertainty rather than invent false precision.

## D-007 — Recurrence can depend on actual completion

The recurrence model must support interval-based tasks where the next due date is derived from the most recent actual completion, not only fixed calendar recurrence.

## D-008 — Search and launch speed are core UX concerns

Task search is not a secondary management screen. It is a primary launch mechanism and must be designed for frequent repeated use.

## D-009 — AI is optional and provider-independent

Core product value must not depend on AI availability.

Support structured text export as a baseline. Direct AI integrations, if added, should be replaceable/provider-independent and user-controlled.

## D-010 — Personal capture should be loosely coupled

Quick personal information capture/inbox may either live inside LifeOps or become a separate companion app later.

Design it so extracting it does not require rewriting the LifeOps core. Possible integration mechanisms can later include shared account identity, APIs, deep links, or another explicit boundary.

## D-011 — Inventory needs product, batch, and unit/open-package distinctions

Inventory should not be represented as a single quantity field only. The model must be capable of representing a product definition, purchases/batches, and individual/open units when dates or consumption tracking require that distinction.

## D-012 — Documentation before implementation

During the current phase, prioritize requirements, domain modeling, use cases, scope, and design decisions before committing to a concrete technical architecture or generating application boilerplate.

> **Status (2026-12-10):** discovery phase closed for v0. Implementation starts with the narrow v0 slice defined in [V0-SCOPE.md](V0-SCOPE.md) (see D-014). The principle still applies to every later phase: decisions are recorded here before or together with the code that depends on them.

## D-013 — Activity-gap reconstruction is optional and low-friction

When no activity is actively being tracked, LifeOps may periodically offer a lightweight check-in to reconstruct the recent untracked gap.

The feature should:

- be configurable and optional;
- avoid prompting while a timer/session is active;
- support skip, snooze, quiet hours, and disabling;
- prefer voice-friendly input on mobile;
- allow one response to describe several small activities;
- require user review before inferred activities or durations become history;
- avoid turning time tracking into constant surveillance or a productivity score.

The first useful implementation should not require AI. A simple voice/text check-in can create reconstructed time records. More advanced parsing can later split one dictated response into several proposed executions and suggest links to existing activity definitions.

If AI is introduced for this workflow, it is an interaction aid for parsing and suggestions. The user's confirmed data remains the source of truth.

---

# Decisions from the v0 planning session (2026-12-10)

## D-014 — Phased delivery: v0 → v1 → v2

- **v0 — local-only PWA.** Task catalog, fast search and launch, check-off completion, timer, manual entry, history. No backend.
- **v1 — backend.** ASP.NET Core API, PostgreSQL, authentication, sync between the device and the server, projects/areas with time goals, recurrence.
- **v2 — AI.** Voice-based activity-gap reconstruction (D-013), MCP server, evals.

Rationale: validate the core promise of the MVP (speed of repeated daily use) as early as possible, while the backend and AI arrive soon enough to matter. Details: [ROADMAP.md](ROADMAP.md).

## D-015 — Client: Angular + Ionic as a PWA; Capacitor later

The client is a single Angular application using Ionic components, shipped as an installable Progressive Web App.

- A PWA gives a no-install demo link and still installs on Android as an app.
- Ionic provides mobile-native interaction patterns (tabs, swipe lists, action sheets) without custom work.
- When native capabilities become necessary (scheduled local notifications, reliable background behavior), the same code base is wrapped with Capacitor into an Android app. No rewrite.

Rejected: Flutter and React Native/Expo (weaker no-install demo, less alignment with the C# + Angular stack); .NET MAUI (weaker mobile ecosystem).

## D-016 — Local-first storage, sync-ready from day one

- v0 stores data only on the device in IndexedDB via Dexie.js.
- Every persisted record carries `id` (UUIDv7, generated on the client), `userId` (`"local"` in v0), `createdAt`, `updatedAt` and `deletedAt` (soft delete), so that server sync can be added in v1 without migrating identities.
- Domain logic is plain TypeScript with no dependency on Angular or Dexie; persistence goes through repository interfaces.
- The app calls `navigator.storage.persist()` on start to reduce the risk of eviction.
- Full export/import as a JSON file is part of v0 (backup while there is no server). The same format is the basis for the structured AI export (D-009) and the first sync.

## D-017 — A task has a default mode, not a fixed type

A task definition has a `defaultMode` (`check` or `timer`). Any task can still be checked off, timed, or entered manually. Every execution has the same shape regardless of how it was recorded (see [DOMAIN-MODEL.md](DOMAIN-MODEL.md)). One model keeps analytics simple and avoids type migrations when the user changes their mind about a task.

## D-018 — Timed executions are made of segments

Pause closes the current segment, resume opens a new one. Time is stored as a list of `[start, end]` segments rather than one interval plus a paused total, because time coverage needs to know *when* time was spent, not only how much.

A check-off execution has no segments. It may carry an estimated duration that is snapshotted from the task's default at completion time.

## D-019 — At most one open execution at a time

Only one execution can be `running` or `paused` at a time. Starting another task while one is open asks the user to stop the current one first. Parallel timers can be reconsidered later. This keeps intervals non-overlapping, which keeps time coverage (REQUIREMENTS §8) and gap reconstruction (D-013) simple.

## D-020 — Recurrence from actual completion (MVP form)

For the MVP, the next due date is always the date of the most recent actual completion plus the interval. Ideal-cadence mode and grace windows (IDEAS → Recurring tasks) are deferred. The model reserves a `recurrence.mode` field for them.

## D-021 — Optional, single-chain hierarchy

- A task belongs to zero or one project, or directly to zero or one area, never both.
- A project belongs to zero or one area.
- Time rolls up along exactly one chain (task → project → area), so it is never double-counted.

## D-022 — Estimated time counts toward goals, always shown by source

Estimated/default durations count toward project time goals and daily totals, but every total is displayed with its breakdown by time source (timer / manual / reconstructed / estimated), as required by D-006. A per-project setting to exclude estimates may be added later.

## D-023 — Manual entry and editing in v0

The user can add a past execution with start/end and edit the segments of an existing one. Editing a timer segment changes that segment's source from `timer` to `manual`. Overlaps with other executions produce a warning but are allowed. Analytics compute the union of intervals so that time is not counted twice.

## D-024 — Home screen and launch flow

- The home screen shows **Favorites** (manually pinned) and **Recent / frequent** (derived automatically from execution history) as tiles. Search opens with one tap.
- One tap on a tile runs the task's default mode: a check task completes immediately (with undo), a timer task starts. A long press offers the alternatives (start timer, check off, add manual entry).
- A persistent active-timer bar (pause / stop) is visible on every screen.
- Search ranking combines fuzzy text relevance on title and aliases with frequency and recency of use.

## D-025 — Languages: English first, German second

The UI ships in English and German from v0. Translations use Transloco with runtime switching. The initial language follows the browser locale, with English as the fallback. Documentation and code are in English.

## D-026 — Backend: modular monolith with vertical slices (v1)

- ASP.NET Core API, structured as a modular monolith. Modules follow domain boundaries: `Tracking` (tasks, executions, segments), `Planning` (recurrence, reminders), `Capture`, later `Inventory`. Modules talk through explicit contracts and in-process events, which keeps Capture extractable (D-010) and Inventory isolated (D-011).
- Vertical slices inside each module.
- EF Core + PostgreSQL.
- .NET Aspire for local orchestration and telemetry.
- OpenAPI is the contract. The Angular client uses a TypeScript client generated from it instead of hand-written DTOs.
- Integration tests run on Testcontainers.

Rejected: microservices (operational overhead without a real need). Classic layered Clean Architecture was considered, but module boundaries matter more here than horizontal layers.

## D-027 — Authentication (v1)

- ASP.NET Core Identity with an httpOnly cookie (`SameSite=Lax`). The client (`lifeops.kuzmenko.dev`) and the API (`api.lifeops.kuzmenko.dev`) share a site, so cookies work without exposing tokens to JavaScript.
- Personal access tokens for non-browser clients such as the MCP server.
- Registration is closed: the owner's account plus a demo account. External login (Google) may come later.

## D-028 — AI scope

In scope (v2):

1. **Voice gap reconstruction** (D-013). A dictation is transcribed, then parsed into proposed executions linked to catalog tasks via structured output. The user reviews and confirms; nothing is saved without confirmation.
2. **MCP server.** Read-only tools over the user's data (e.g. time by project, executions, overdue recurring tasks), so any MCP-capable assistant can analyze it. This is the provider-independent integration from D-009.
3. **Evals** for the gap parser: a labelled dataset of dictations (EN/DE/RU) with metrics for activity split, task linking, duration accuracy and schema validity.

Later, only if 1 and 2 are used: weekly review agent, natural-language quick add. Rejected: embedding-based task search (fuzzy search is enough for a catalog of this size).

## D-029 — AI architecture and providers

- LLM access goes through `Microsoft.Extensions.AI` (`IChatClient`). Provider and model are configured **per feature**, so a provider can be swapped by configuration.
- Default LLM: **Claude Haiku 5.5** (`claude-haiku-5-5`), at low or medium effort as decided by evals.
- Default speech-to-text: **Groq Whisper**, behind a speech-to-text abstraction (`ISpeechToTextClient` if it is stable when we start, otherwise a thin own interface). The browser records audio, the API transcribes. The Web Speech API is the fallback when offline, out of quota, or when the provider fails.
- A second adapter (OpenAI) exists for both roles as a fallback and to prove the abstraction.
- Changing the model or provider of a feature requires an eval run first. Eval comparison set: Haiku 5.5 (low and medium effort), Sonnet 5.5 as the quality ceiling, one OpenAI model, DeepSeek Flash via the OpenAI-compatible adapter.
- DeepSeek was considered as the default and rejected for personal data because of data jurisdiction (GDPR). It remains an eval contender.
- Evals run manually and on pull requests that touch prompts or AI modules (path filter), not on every push.

## D-030 — AI cost and abuse controls

- Per-user quotas: generous for the owner, strict for the demo account.
- Global daily AI budget tracked in the database, plus a hard spend limit at each provider.
- The ASP.NET Core rate limiter applies per user and per IP to AI and speech endpoints.
- When the demo quota is exhausted, the demo falls back to recorded, clearly labelled responses.

## D-031 — Hosting and delivery

- **Client:** Cloudflare Pages, custom domain `lifeops.kuzmenko.dev`. The domain's DNS stays with its current provider, with a `CNAME lifeops → <project>.pages.dev`. Moving the zone to Cloudflare is a separate, later decision, taken when the API needs Cloudflare's proxy.
- **Client CI/CD:** GitHub Actions runs lint → unit → build → e2e → `wrangler pages deploy`. `main` deploys to production, other branches get preview URLs. Nothing deploys when a step fails.
- **Updates:** the Angular service worker picks up a new version on the next launch and offers a reload. IndexedDB data is untouched.
- **API (v1):** a Docker container on an existing self-hosted Linux server behind a reverse proxy with automatic TLS, using its own database and least-privilege role on a PostgreSQL instance covered by the server's backup and restore routine. GitHub Actions builds the image, pushes it to GHCR, and deploys over SSH on a private network (`docker compose pull && up -d`). Server-side changes follow the server's own operations runbook.

## D-032 — Testing

- Domain logic (segments, time sources, recurrence, aggregation, search ranking) is covered by Vitest unit tests, written test-first.
- Main user flows are covered by Playwright e2e tests on a mobile viewport.
- Backend (v1): unit tests for slices plus integration tests on Testcontainers.

## D-033 — Repository, visibility and demo

- Monorepo: `docs/`, `apps/web/` (Angular PWA), later `apps/api/` (ASP.NET Core).
- The repository stays private until v0 is presentable, then becomes public as a portfolio project. Review documents for personal data before publishing.
- On first launch the app offers **Start empty** or **Load demo data** (a couple of weeks of realistic history), so the public demo never looks empty.
