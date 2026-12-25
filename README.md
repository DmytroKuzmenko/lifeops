# LifeOps

[![ci](https://github.com/DmytroKuzmenko/lifeops/actions/workflows/ci.yml/badge.svg)](https://github.com/DmytroKuzmenko/lifeops/actions/workflows/ci.yml)

A mobile-first personal operating system for everyday life: start an activity in one tap, keep an honest record of where the time went, and keep routines from slipping.

**Live demo: [lifeops.kuzmenko.dev](https://lifeops.kuzmenko.dev)** — choose *Load demo data* on the welcome screen to explore two weeks of sample history. Everything stays in your browser.

<p align="center">
  <img src="docs/images/demo.webp" width="360" alt="Animated demo: one tap starts a timer for German lesson, a tap on Reading switches to it after a confirmation, the timer is stopped, and the history shows both entries">
</p>

Starting an activity with one tap, switching to another, stopping it, and finding both in the history. The clock is moved forward between the steps ([how it is recorded](docs/demo/README.md)).

| Home | History | Long press | Search | Dark |
|---|---|---|---|---|
| <img src="docs/images/home.png" width="160" alt="Home screen with favorite tiles and a running timer"> | <img src="docs/images/history.png" width="160" alt="History grouped by day with totals by time source"> | <img src="docs/images/long-press.png" width="160" alt="Long-press menu with start timer, check off, manual entry and edit"> | <img src="docs/images/search.png" width="160" alt="Search finding Reading despite the typo redaing"> | <img src="docs/images/home-dark.png" width="160" alt="Home screen in dark mode"> |

## Why

Task apps, time trackers and habit apps each hold a piece of the day. LifeOps puts them on one model: a task can be started with a timer, checked off, entered after the fact, and it all lands in one history that never pretends to be more precise than it is. The first version proves the core loop — *is it fast enough to use every day?* — before anything else gets built.

## What v0 does

- **One-tap launch.** Favorite and recently used tasks are tiles; a tap runs the task's default mode (timer or check-off), a long press offers the alternatives.
- **Timer.** Start, pause, resume, stop, discard. One open timer at a time, with a confirmation before switching. The timer survives reloads and restarts because it is stored as timestamps, not as a running clock.
- **Honest time records.** Every interval keeps its source — *timer*, *manual* or *estimated* — and daily totals show them separately. Overlaps are counted once; time crossing midnight is split between days, including on 23- and 25-hour DST days.
- **Manual entry and editing** with validation; editing a timed interval marks it as manual.
- **Fuzzy search** that tolerates typos and aliases and ranks by how often and how recently a task is used.
- **Offline-first PWA.** Installable, works without a network, asks before updating, keeps data in IndexedDB with JSON export/import.
- **English and German**, light and dark theme.

## Architecture

```mermaid
flowchart LR
  subgraph web["apps/web — Angular + Ionic PWA"]
    UI["Pages and components<br/>(signals, standalone)"]
    SVC["Application services<br/>ActivityService, HistoryService, …"]
    ADP["Dexie adapters<br/>(IndexedDB)"]
    SW["Service worker<br/>offline + updates"]
  end
  subgraph domain["packages/domain — framework-free TypeScript"]
    RULES["Rules<br/>executions, time accounting,<br/>time zones, search, import"]
    PORTS["Ports<br/>repository interfaces"]
  end
  UI --> SVC --> RULES
  SVC --> PORTS
  ADP -. implements .-> PORTS
```

- **The domain has no framework and no dependencies.** Time and ids are injected through a `DomainContext`, so every rule is deterministic and tested in isolation ([DOMAIN-MODEL.md](docs/DOMAIN-MODEL.md)).
- **Local-first and sync-ready** (D-016): UUIDv7 ids, `userId`, `updatedAt` and soft deletes on every record; persistence goes through ports that a sync-capable adapter will implement in v1.
- **One execution model** for timers, check-offs and manual entries (D-017, D-018): an execution is a list of segments, each with its own time source.
- **Decisions are written down** before or with the code that depends on them: [DECISIONS.md](docs/DECISIONS.md) (D-001 – D-033).

## Quality

| What | How |
|---|---|
| Domain rules | Vitest, written test-first; ≥ 90% coverage enforced in CI |
| App services and storage | Vitest with an in-memory IndexedDB (fake-indexeddb) |
| User flows | Playwright in Chromium, Firefox and WebKit on phone-sized touch screens (Pixel 7, iPhone 15) with a fixed clock and time zone |
| Accessibility | axe-core audit of every screen in light and dark mode (WCAG 2.1 AA), plus a 44 px touch-target check |
| PWA | Playwright against the production build in the same three engines: manifest, service worker, full offline use with the server stopped |
| Performance | ~0.35 s to the first tile with 4× CPU throttling (`apps/web/scripts/measure-startup.mjs`) |

**CI/CD** (GitHub Actions): domain checks → lint, unit tests and build → e2e in three browser engines in parallel → deploy to Cloudflare Pages. `main` goes to production, every branch gets a preview URL, and nothing deploys when a step fails.

## Limitations

LifeOps v0 is a personal project and a portfolio piece, **not production software**.

- **Your data lives in one browser.** There is no account, sync or server backup. Clearing the site data or losing the phone deletes everything that was not exported to JSON.
- **Not confirmed on a real phone.** Installation and cold start have only been checked in emulated Chromium; both criteria are still open in [V0-SCOPE.md](docs/V0-SCOPE.md).
- **Not tested in Safari or on an iPhone.** The browser tests run in Chromium, Firefox and WebKit, but Playwright's WebKit is a Linux build of Safari's engine with an iPhone's screen size. It does not replace a real iPhone: installing to the home screen, and how iOS treats stored data, are unchecked. Firefox is the desktop version with a phone-sized screen, not Firefox for Android.
- **The update prompt is tested with a stand-in** for the service worker's update API, not with a real new version.
- **No reminders, recurring tasks, projects or goals yet.** They belong to v1; the [concept](docs/CONCEPT.md) and [requirements](docs/REQUIREMENTS.md) describe more than the app does.
- **No Content-Security-Policy** is set on the demo site.

## Tech stack

| Area | v0 | Planned |
|---|---|---|
| Client | Angular 22, Ionic 9, signals, Transloco (EN/DE) | Capacitor for native notifications |
| Storage | IndexedDB via Dexie, UUIDv7 | Sync with the server (outbox + change log) |
| Backend | — | ASP.NET Core modular monolith, EF Core, PostgreSQL, .NET Aspire (v1) |
| AI | — | Voice gap reconstruction with structured output, MCP server, evals (v2) |
| Delivery | GitHub Actions, Cloudflare Pages | Docker on a self-hosted server for the API |

See the [roadmap](docs/ROADMAP.md) for what v1 and v2 add and why.

## Development

Requirements: Node.js 24 (see `.node-version`) and pnpm via Corepack (`corepack enable pnpm`).

```bash
pnpm install
pnpm start                  # dev server at http://localhost:4200
pnpm test                   # unit tests (domain + web)
pnpm lint && pnpm typecheck
pnpm build                  # production build with service worker
pnpm --filter web e2e       # Playwright in three engines: dev server + production build (needs `pnpm --filter web exec playwright install`)
```

Useful scripts in `apps/web/scripts`: `generate-icons.mjs` (icon set from `icon.svg`), `readme-screenshots.mjs` (the images above), `measure-startup.mjs` (startup timing).

```
apps/web/          Angular + Ionic PWA
packages/domain/   domain model and rules (framework-free TypeScript)
docs/              concept, requirements, decisions, domain model, scope, roadmap
.github/           CI/CD
```

## How it was built

LifeOps is developed with an AI coding assistant ([Claude Code](https://www.anthropic.com/claude-code)) under my direction. I own the product and the decisions: the concept, requirements and every entry in [DECISIONS.md](docs/DECISIONS.md) were agreed before the code that depends on them. The assistant writes code against tests and acceptance criteria, and changes land only through the same CI gates as any other change. Commits it co-authored say so in their trailers.

## Documentation

- [Concept](docs/CONCEPT.md) and [requirements](docs/REQUIREMENTS.md) — the full product idea, intentionally broader than v0
- [Decisions](docs/DECISIONS.md) — what was decided and why
- [Domain model](docs/DOMAIN-MODEL.md) — entities, invariants, time accounting, search ranking
- [v0 scope](docs/V0-SCOPE.md) — features with acceptance criteria
- [Roadmap](docs/ROADMAP.md) · [Idea backlog](docs/IDEAS.md) · [MVP draft](docs/MVP.md)

## License

The source is public so the project can be reviewed. No license is granted: all rights reserved. See [LICENSE](LICENSE).
