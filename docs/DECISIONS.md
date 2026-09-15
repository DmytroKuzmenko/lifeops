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

- timer-tracked time;
- manually entered actual time;
- estimated/default time.

Estimated time must never masquerade as directly observed time.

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
