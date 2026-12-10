# LifeOps

LifeOps is a personal, mobile-first life management system for tasks, time, habits, measurements, routines, projects, inventory, and personal analytics.

The project starts as a tool for one primary user, but the data model and architecture should remain ready for multiple users later without turning the first version into an overbuilt SaaS product.

## Current status

Discovery for the first slice is complete. Implementation of **v0** (a local-only, installable PWA) is in progress. Live build: **https://lifeops.kuzmenko.dev**. See the [roadmap](docs/ROADMAP.md) and the [v0 scope](docs/V0-SCOPE.md).

## Tech stack

| Area | Choice |
|---|---|
| Client | Angular + Ionic, Progressive Web App (Capacitor later) |
| Local storage | IndexedDB via Dexie.js, sync-ready model |
| i18n | Transloco, English and German |
| Tests | Vitest (domain, test-first), Playwright (mobile e2e) |
| Delivery | GitHub Actions → Cloudflare Pages (`lifeops.kuzmenko.dev`) |
| Backend (v1) | ASP.NET Core modular monolith, EF Core, PostgreSQL, .NET Aspire |
| AI (v2) | Microsoft.Extensions.AI, Claude Haiku 5.5, Groq Whisper, MCP server, evals |

## Product principles

- Mobile-first and optimized for frequent, low-friction use.
- Tasks, habits, time tracking, reminders, projects, measurements, and analytics should work together instead of as isolated features.
- Fast task launch matters more than feature density.
- The system should remain extensible without requiring a low-code task builder in the first version.
- Actual time, manually entered time, and estimated/default time must remain distinguishable in analytics.
- AI integration should be optional and provider-independent.
- Exporting selected data as structured text for manual analysis in ChatGPT, Claude, or another AI should work even without API/MCP integration.

## Development

Requirements: Node.js 24 (see `.node-version`) and pnpm via Corepack (`corepack enable pnpm`).

```bash
pnpm install
pnpm start                 # dev server at http://localhost:4200
pnpm test                  # all unit tests (domain + web)
pnpm typecheck             # TypeScript checks
pnpm --filter web test     # web unit tests (Vitest)
pnpm --filter web lint     # ESLint
pnpm --filter web e2e      # Playwright, mobile viewport (needs `playwright install chromium`)
pnpm build                 # production build with service worker
```

Repository layout:

```
apps/web/        Angular + Ionic PWA
packages/domain/ domain model and rules (framework-free TypeScript, test-first)
docs/            product and architecture documentation
.github/         CI/CD (lint → unit → build → e2e → Cloudflare Pages)
```

## Documentation

- [Concept](docs/CONCEPT.md)
- [Requirements](docs/REQUIREMENTS.md)
- [Product decisions](docs/DECISIONS.md)
- [Idea backlog](docs/IDEAS.md)
- [MVP scope](docs/MVP.md)
- [Roadmap](docs/ROADMAP.md)
- [v0 scope and acceptance criteria](docs/V0-SCOPE.md)
- [Domain model](docs/DOMAIN-MODEL.md)

## Working name

**LifeOps** is currently a working name/codename and can be changed later without affecting the product concept.
