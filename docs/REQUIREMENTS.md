# Functional Requirements

This document captures currently known product requirements. It is intentionally broader than the first MVP.

## 1. Tasks and activities

### 1.1 Simple completion tasks

Support very fast binary actions that only need a completion mark.

Examples:

- took pills after lunch;
- brushed teeth;
- changed bed linen;
- cleaned bathroom.

Completion history must be stored.

### 1.2 Recurring tasks based on actual completion

Support recurring tasks whose next due date is calculated from the actual completion date rather than from a fixed calendar anchor.

Examples:

- change bed linen at least every 2 weeks;
- replace toothbrush every 3 months;
- shave neck at least weekly;
- haircut every 2 weeks;
- clean toilet/bathroom;
- vacuum;
- trim nails at least weekly.

Requirements:

- task can be completed earlier than required;
- next due date can move based on actual completion;
- completion history is preserved;
- upcoming tasks can be shown in advance;
- user can configure a horizon such as `show tasks due within N days`;
- reminders/notifications should be possible.

Exact recurrence semantics still need refinement.

### 1.3 Time-tracked tasks

A task/activity may have a timer with:

- start;
- pause;
- resume;
- stop.

Pomodoro-style modes may be added later.

Examples:

- reading;
- watching a movie;
- rest;
- morning routine;
- evening routine;
- breakfast/lunch/dinner.

### 1.4 Manual time entry

For simple/standalone tasks only, allow retroactive entry of actual start and end times when the timer was forgotten.

Do not use this mechanism for complex/composite workouts or multistep sessions where reconstructing a session afterward would be misleading.

### 1.5 Estimated/default duration

Simple tasks may define a default/estimated duration.

Examples:

- change bed linen: 15 min;
- clean bathroom: 25 min.

If a task is completed without actual time tracking, the default duration may contribute to time analytics.

The system must distinguish:

- actual tracked time;
- manually entered actual time;
- estimated/default time.

These sources must never be silently merged as if they had equal accuracy.

## 2. Configurable task parameters

A task may define one or more parameters/fields that are filled for each execution/session.

Each parameter should support:

- name;
- data type;
- required/optional flag;
- default value where relevant;
- unit where relevant.

Initial/likely parameter types:

- string;
- number;
- date/time;
- boolean;
- duration;
- choice/list;
- measurement with unit.

Example:

Task: `Watch a movie`

Execution parameter:

- `Movie title` — string — required or optional according to task configuration.

This allows all movie sessions to aggregate under one task while preserving the exact title in session history.

## 3. Quantitative tasks

Support tasks with cumulative numeric completion.

Example:

- target: 45 pushups per day;
- execution: 15 + 15 + 15.

The system should aggregate partial completions toward the period target.

## 4. Measurements

Scheduled tasks may request numeric/value input instead of only a completion mark.

Examples:

- sleep start time and sleep duration daily;
- weight twice per week;
- waist circumference weekly;
- biceps circumference weekly;
- glute circumference weekly.

Requirements:

- metric name;
- value;
- unit;
- frequency/schedule;
- history;
- trend/change over time;
- later charts/reports.

### 4.1 Measurement sessions

Several measurements can be grouped into one measurement session.

Example: weekly body measurements session containing waist, biceps, and glutes.

Each metric keeps its own independent history and analytics.

## 5. Workouts and composite routines

Support structured sessions composed of blocks/exercises.

Example strength exercise:

- curls;
- 3 sets;
- 12 reps;
- 13.5 kg.

A workout/routine may contain multiple blocks such as arms, legs, and back.

For each exercise, configurable fields may include:

- reps;
- seconds;
- weight;
- sets;
- other future parameter types.

Requirements:

- whole-session start time;
- whole-session end time;
- show previous execution date;
- show previous values;
- enter current values;
- store history.

Display modes may include:

- one exercise at a time during execution;
- compact overview / end-of-session confirmation.

Value behavior can be configurable:

- reuse last value;
- use fixed target/default;
- require manual entry every time.

Completion behavior for prefilled exercises may support:

- pre-marked complete, user unchecks skipped items;
- require explicit completion per exercise.

Example rehab/back routine:

- foot/toe twists — 20;
- knee twists — 20;
- knees together — 20;
- plank — 30 sec x1;
- dead bug — 20 reps.

## 6. Areas and projects

Activities/tasks should be assignable to global life areas/directions and projects.

Potential hierarchy:

`Area -> Project -> Task/Activity`

Examples of areas/projects:

- health improvement;
- German language;
- job search.

### 6.1 Minimum project time goals

A project may define minimum desired time for one or more periods:

- per day;
- per week;
- per month.

Actual time from linked tasks/activities is aggregated into the project.

Reports should show:

- progress toward target;
- remaining time;
- under-allocation / missed target.

## 7. Fast task discovery and launch

Fast task lookup is a core UX requirement because the app will be opened frequently.

Search should support:

- task name;
- keywords/aliases;
- results beginning after roughly 3 typed characters;
- typo tolerance / fuzzy matching;
- ranking by usage frequency;
- ranking by recent usage;
- likely combined relevance score.

Consider a dedicated:

- Favorites section;
- Quick Tasks section;
- frequently used/recent tasks section.

Exact ranking algorithm remains open.

## 8. Daily time coverage

Provide a daily metric/report showing how much of the day has been assigned to known activities.

Purpose:

- understand where time actually went;
- improve awareness rather than only measure productivity.

Potential time sources:

- actual timer intervals;
- manually entered actual time;
- estimated/default durations for completed simple tasks.

These sources must remain distinguishable in reporting.

The system may show a percentage of the day covered by known activities.

## 9. Household inventory and purchase planning

Support inventory tracking for household consumables and food.

Examples:

- household chemicals;
- toothpaste;
- canned food;
- other consumables.

### 9.1 Product/inventory tracking

For consumable products support:

- product type;
- purchase event;
- quantity in stock;
- concrete package/unit;
- photo;
- date package was opened;
- date package was finished/replaced;
- approximate remaining amount;
- optional estimate of how many days/weeks remain.

The model should distinguish:

- product definition/type;
- purchase/batch;
- individual/open package where necessary.

### 9.2 Consumption forecasting

Use historical usage to estimate:

- consumption rate;
- expected depletion date;
- when item should enter the shopping list.

### 9.3 Stock-ahead strategy

For non-perishable items support:

- target reserve level;
- buying ahead;
- larger purchase during discounts/promotions;
- buying extra to reduce shopping frequency.

### 9.4 Expiration dates

For perishable/expiring products support expiration date per relevant unit/batch and warnings before expiry.

## 10. Personal capture / inbox

Support fast capture of information during the day.

Primary use case: replacing the current habit of sending messages to oneself and later struggling to find them.

Capture should support at least:

- text;
- links;
- images/photos;
- notes.

Mobile operating-system Share integration should allow sending content from other apps into the inbox.

Automatically store capture date/time.

Later capabilities may include:

- full-text search;
- tags;
- categories;
- relation to area/project/task;
- processing inbox items into tasks or notes.

This capability may eventually become a separate companion application if keeping it inside LifeOps harms product simplicity.

## 11. AI analysis and export

### 11.1 Structured text export

Allow exporting selected data as readable structured text for manual use with external AI tools.

Filters should eventually include:

- period/date range;
- area/project;
- data types;
- selected reports/metrics.

### 11.2 Direct AI integration

Possible future integrations:

- external LLM API;
- MCP-style interfaces;
- multiple AI providers.

User should control exactly which data is sent.

LifeOps must not be hard-wired to a single provider.

## 12. Calendar and reminders

The system should eventually support reminders/notifications and may integrate with Google Calendar.

Calendar, reminders, tasks, habits, and time tracking should form a connected workflow rather than separate data silos.

## 13. Analytics

Expected analytics areas include:

- task completion history;
- recurring-task lateness/upcoming status;
- time by task/project/area;
- daily/weekly/monthly project quota completion;
- measurement trends;
- workout history;
- inventory consumption and depletion forecast;
- day time coverage;
- actual vs estimated time source breakdown.

More detailed analytics will be specified later.
