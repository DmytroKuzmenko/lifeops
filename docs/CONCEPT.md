# Product Concept

## Vision

LifeOps is a mobile-first personal operating system for understanding and managing everyday life: what needs to be done, where time goes, whether important routines are maintained, how personal metrics change, and when recurring needs or supplies require attention.

The product is intended first for the owner himself, but its architecture should be clean enough to support additional users later.

## Core idea

The system combines several domains that are usually split across different apps:

- tasks and recurring routines;
- time tracking;
- reminders and calendar-like planning;
- habits;
- quantitative goals;
- workouts and structured exercise routines;
- personal measurements;
- projects and life areas;
- analytics;
- household inventory and replenishment forecasting;
- optional AI-assisted analysis.

These domains should not feel like separate mini-apps. A planned activity may have a reminder, be started with a timer, collect execution-specific parameters, count toward a project goal, update a habit, and later appear in analytics.

## Mobile-first interaction model

The phone is the primary client because it is usually available at the moment an activity starts or ends. Common actions should require very few taps:

- find and start a task;
- pause/resume/stop a timer;
- mark a routine complete;
- enter a numeric value;
- confirm an exercise;
- record a measurement;
- log a purchase or opened package;
- quickly capture information.

The architecture should not prevent web or desktop clients later.

## Organizational model

A likely hierarchy is:

`Area / Direction -> Project -> Task / Activity`

Examples of areas include health improvement, language learning, and job search. Exact semantics can still evolve.

Projects can aggregate time from linked tasks and may have minimum time goals per day, week, and/or month.

## Extensibility

LifeOps should support several built-in task types, but it should not begin as a complex low-code workflow builder.

Instead, the data model should allow tasks to define one or more execution parameters such as:

- string;
- number;
- date/time;
- boolean;
- duration;
- choice/list;
- measurement with unit.

Each parameter can be required or optional and may have a default value where useful.

For example, the reusable task `Watch a movie` can start a time-tracking session while asking for the movie title. The generic task stays the same for analytics, while the concrete title is stored on the individual execution/session.

## AI and export

AI is optional. Selected data may later be sent to an external model through an API or MCP-style integration, but LifeOps must not depend on any single provider.

A basic fallback must always exist: export selected data and reports as structured text that can be copied into ChatGPT, Claude, or another AI tool. The export should allow selection by period, area/project, and data type.

## Personal information capture

A quick-capture/inbox capability is useful for collecting text, links, images, and notes from other mobile apps through the operating system's Share action. This may remain a LifeOps module or become a separate companion application if keeping it inside LifeOps would overload the product.

The module should therefore remain loosely coupled to the rest of the system.
