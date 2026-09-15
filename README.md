# LifeOps

LifeOps is a personal, mobile-first life management system for tasks, time, habits, measurements, routines, projects, inventory, and personal analytics.

The project starts as a tool for one primary user, but the data model and architecture should remain ready for multiple users later without turning the first version into an overbuilt SaaS product.

## Current status

This repository is currently in the product-discovery and requirements phase. The goal is to capture ideas, define the domain model, agree on product decisions, and only then move into implementation.

## Product principles

- Mobile-first and optimized for frequent, low-friction use.
- Tasks, habits, time tracking, reminders, projects, measurements, and analytics should work together instead of as isolated features.
- Fast task launch matters more than feature density.
- The system should remain extensible without requiring a low-code task builder in the first version.
- Actual time, manually entered time, and estimated/default time must remain distinguishable in analytics.
- AI integration should be optional and provider-independent.
- Exporting selected data as structured text for manual analysis in ChatGPT, Claude, or another AI should work even without API/MCP integration.

## Documentation

- [Concept](docs/CONCEPT.md)
- [Requirements](docs/REQUIREMENTS.md)
- [Product decisions](docs/DECISIONS.md)
- [Idea backlog](docs/IDEAS.md)
- [MVP scope](docs/MVP.md)

## Working name

**LifeOps** is currently a working name/codename and can be changed later without affecting the product concept.
