# Roadmap

LifeOps is both a personal daily tool and a public portfolio project. Each phase must be genuinely useful on its own and show a distinct engineering skill set, without adding features only for show.

| Phase | Theme | What it proves |
|---|---|---|
| **v0** | Local-only PWA | The core daily loop is fast enough to live with. Angular, offline-first, domain modeling, CI/CD. |
| **v1** | Backend and sync | C#/.NET backend: modular monolith, PostgreSQL, auth, offline sync, OpenAPI contract. |
| **v2** | AI | Applied AI: speech → structured output with human review, MCP server, evals, cost controls. |

## v0 — Local-only PWA

Scope and acceptance criteria: [V0-SCOPE.md](V0-SCOPE.md).

## v1 — Backend, sync and planning

- ASP.NET Core API as a modular monolith (D-026), .NET Aspire, EF Core + PostgreSQL, OpenAPI → generated TypeScript client.
- Authentication with ASP.NET Core Identity cookies, owner and demo accounts, personal access tokens (D-027).
- **Sync:** client outbox of changes, server change log, last-writer-wins per record by `updatedAt`, soft-delete tombstones. The app keeps working offline.
- Projects and areas in the UI, with daily/weekly/monthly time goals and progress by time source (D-021, D-022).
- Recurrence from actual completion, with an upcoming/overdue list (D-020).
- Execution parameters: string, number, boolean.
- Ongoing-timer notification and recurrence reminders. This is likely the point to add the Capacitor Android wrapper (D-015).
- Deployment as a container on a self-hosted server behind a reverse proxy (D-031).

## v2 — AI

- Voice gap reconstruction: check-in prompt after an untracked gap, recording → Groq Whisper → Claude Haiku 5.5 structured output → review screen → confirmed executions (D-013, D-028, D-029).
- Eval suite for the gap parser with a model/provider comparison report (D-029).
- MCP server with read-only tools and personal access tokens (D-028).
- Quotas, budgets and rate limits for owner and demo (D-030).
- Structured text export for manual AI analysis (D-009).

## Later (unordered)

Weekly review agent · natural-language quick add · measurements and measurement sessions · cumulative quantity tasks · daily time-coverage analytics · workouts · inventory · personal capture/inbox (possibly a companion app) · Google Calendar · web dashboard.
