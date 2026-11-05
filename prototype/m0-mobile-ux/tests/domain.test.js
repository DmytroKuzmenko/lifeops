// Focused checks for the rules the UX depends on (M1 spec §C scenario matrix, a few rows).
// Run:  node --test prototype/m0-mobile-ux/tests/domain.test.js
const test = require('node:test');
const assert = require('node:assert');
const LO = require('../domain.js');
const LOData = require('../data.js');

const T = '2026-11-05';

function world() {
  const s = LO.newState();
  const mk = (o) => { const n = LO.nextSeq(s); const t = Object.assign({ id: 't' + n, rec: n, name: 'Task ' + n, aliases: [], is_favorite: false, due_on: null, daily_target: null, interval_count: null, interval_unit: null, first_due_on: null, snoozed_until: null, archived_at: null }, o); s.tasks.push(t); return t; };
  const done = (t, date, time) => LO.completeTask(s, t.id, { date, time }, T);
  return { s, mk, done };
}
const sec = (s, t, day) => LO.statusOf(s, t, day || T).section;

test('month arithmetic clamps to month end, no memory (SM-13)', () => {
  assert.strictEqual(LO.addMonths('2026-01-31', 1), '2026-02-28');
  assert.strictEqual(LO.addMonths('2028-01-31', 1), '2028-02-29');
  assert.strictEqual(LO.addMonths('2026-08-31', 3), '2026-11-30');
  assert.strictEqual(LO.addMonths(LO.addMonths('2026-01-31', 1), 1), '2026-03-28');
});

test('interval: early and late completion both move due from the actual date (SM-10, SM-11)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'interval', interval_count: 14, interval_unit: 'day', first_due_on: '2026-10-01' });
  done(t, '2026-10-10');
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-10-24');
  done(t, '2026-10-20'); // early
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-03');
  done(t, '2026-11-01'); // late relative to the old due date
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-15');
});

test('interval: backdating earlier than the latest does not move due (SM-14); deleting the latest recomputes (SM-17)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'interval', interval_count: 14, interval_unit: 'day', first_due_on: '2026-10-01' });
  done(t, '2026-10-24');
  const latest = done(t, '2026-11-04');
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-18');
  done(t, '2026-10-30');
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-18');
  LO.deleteExecution(s, latest.id, T);
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-13'); // from Oct 30
});

test('missed days leave no debt: daily is never overdue (SM-07, SM-31)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'daily', daily_target: 2 });
  done(t, '2026-11-04');
  assert.strictEqual(sec(s, t), 'today');
  assert.strictEqual(sec(s, t, '2026-11-12'), 'today');
  assert.strictEqual(LO.statusOf(s, t, T).progress, 0);
});

test('daily target: k/N then Done today (SM-05, SM-06)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'daily', daily_target: 2 });
  done(t, T, '08:00');
  assert.strictEqual(LO.describe(LO.statusOf(s, t, T), T).label, '1/2 today');
  done(t, T, '22:10');
  const st = LO.statusOf(s, t, T);
  assert.strictEqual(st.section, 'done');
  assert.ok(st.satisfied);
});

test('overdue interval shows true lateness once, in one section (SM-12, TD-1)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'interval', interval_count: 14, interval_unit: 'day', first_due_on: '2026-09-01' });
  done(t, '2026-10-10');
  const b = LO.buildToday(s, T);
  assert.strictEqual(b.overdue.length, 1);
  assert.strictEqual(b.overdue[0].lateness, 12);
  assert.strictEqual(b.quick.length + b.today.length + b.upcoming.length, 0);
});

test('snooze hides without touching due; reappears with true lateness (SM-19, SM-22)', () => {
  const { s, mk } = world();
  const t = mk({ kind: 'one_off', due_on: '2026-11-03' });
  LO.setSnooze(s, t.id, '2026-11-08', T);
  assert.strictEqual(sec(s, t), 'snoozed');
  assert.strictEqual(t.due_on, '2026-11-03');
  const back = LO.statusOf(s, t, '2026-11-08');
  assert.strictEqual(back.section, 'overdue');
  assert.strictEqual(back.lateness, 5);
  assert.throws(() => LO.setSnooze(s, t.id, T, T)); // today or earlier is rejected
});

test('completing today clears the snooze; Undo (snapshot) restores it (SM-20, SN-6)', () => {
  const { s, mk } = world();
  const t = mk({ kind: 'interval', interval_count: 7, interval_unit: 'day', first_due_on: '2026-11-01' });
  LO.setSnooze(s, t.id, '2026-11-10', T);
  const snap = JSON.stringify({ tasks: s.tasks, executions: s.executions });
  LO.completeTask(s, t.id, { date: T }, T);
  assert.strictEqual(t.snoozed_until, null);
  const restored = JSON.parse(snap);
  assert.strictEqual(restored.tasks[0].snoozed_until, '2026-11-10');
  assert.strictEqual(restored.executions.length, 0);
});

test('future dates are rejected; backdating is allowed (SM-18, AD-1)', () => {
  const { s, mk } = world();
  const t = mk({ kind: 'as_needed' });
  assert.throws(() => LO.completeTask(s, t.id, { date: '2026-11-09' }, T));
  assert.doesNotThrow(() => LO.completeTask(s, t.id, { date: '2026-10-01' }, T));
});

test('as-needed tasks are never overdue/today and live in Quick with xN (SM-32)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'as_needed', is_favorite: true });
  for (let i = 0; i < 3; i++) done(t, T);
  const b = LO.buildToday(s, T);
  assert.strictEqual(b.quick.length, 1);
  assert.strictEqual(b.done.length, 0);
  assert.strictEqual(LO.describe(b.quick[0], T).label, '×3 today');
});

test('one-off: delete only completion reopens it, old due date kept (SM-04)', () => {
  const { s, mk, done } = world();
  const t = mk({ kind: 'one_off', due_on: '2026-11-07' });
  const e = done(t, T);
  assert.strictEqual(sec(s, t), 'done');
  LO.deleteExecution(s, e.id, T);
  assert.strictEqual(sec(s, t), 'upcoming');
  LO.restoreExecution(s, e.id);
  assert.strictEqual(sec(s, t), 'done');
});

test('horizon controls Upcoming (SM-34, TD-3)', () => {
  const { s, mk } = world();
  const t = mk({ kind: 'one_off', due_on: '2026-11-15' });
  assert.strictEqual(sec(s, t), 'later');
  s.settings.upcoming_horizon_days = 10;
  assert.strictEqual(sec(s, t), 'upcoming');
  s.settings.upcoming_horizon_days = 0;
  const t2 = mk({ kind: 'one_off', due_on: '2026-11-06' });
  assert.strictEqual(sec(s, t2), 'later');
});

test('search: ignores case/diacritics, aliases, ranking, create row (SM-36, SE-1..4)', () => {
  const { s, mk } = world();
  mk({ name: 'Coffee at the Café' });
  mk({ name: 'Vacuum' });
  mk({ name: 'Change bed linen', aliases: ['sheets'] });
  assert.strictEqual(LO.search(s, 'cafe', T).results[0].st.task.name, 'Coffee at the Café');
  assert.strictEqual(LO.search(s, 'vac', T).results.length, 1);
  const r = LO.search(s, 'shee', T);
  assert.strictEqual(r.results[0].alias, 'sheets');
  assert.ok(r.canCreate);
  assert.ok(!LO.search(s, 'vacuum', T).canCreate); // exact name exists
  assert.strictEqual(LO.search(s, '', T).mode, 'recents');
});

test('archived tasks disappear from Today and Search but keep history (AR-1, AR-2)', () => {
  const { s, mk, done } = world();
  const t = mk({ name: 'Vacuum', kind: 'interval', interval_count: 1, interval_unit: 'week', first_due_on: '2026-11-01' });
  done(t, '2026-10-20');
  LO.setArchived(s, t.id, true, T);
  const b = LO.buildToday(s, T);
  assert.strictEqual(b.overdue.length + b.today.length + b.quick.length, 0);
  assert.strictEqual(LO.search(s, 'vacuum', T).results.length, 0);
  assert.strictEqual(LO.liveFor(s, t.id).length, 1);
  assert.throws(() => LO.completeTask(s, t.id, {}, T));
});

test('editing a task never touches executions (ED-1)', () => {
  const { s, mk, done } = world();
  const t = mk({ name: 'Vacuum', kind: 'interval', interval_count: 14, interval_unit: 'day', first_due_on: '2026-10-01' });
  done(t, '2026-10-24');
  const before = JSON.stringify(s.executions);
  const d = LO.taskToDraft(t, T); d.name = 'Vacuum the flat'; d.count = 28; d.unit = 'day';
  LO.updateTask(s, t.id, d, T);
  assert.strictEqual(JSON.stringify(s.executions), before);
  assert.strictEqual(LO.dueOnFor(t, LO.liveFor(s, t.id)), '2026-11-21'); // 28 d from Oct 24 (SM-25)
});

test('seed scenarios build and Today shows every section exactly once', () => {
  for (const sc of LOData.SCENARIOS) {
    const st = LOData.build(sc.id, T);
    const b = LO.buildToday(st, T);
    const seen = new Set();
    for (const k of ['overdue', 'today', 'done', 'anytime', 'upcoming', 'quick']) {
      for (const x of b[k]) { assert.ok(!seen.has(x.id), `${sc.id}: ${x.task.name} appears twice`); seen.add(x.id); }
    }
  }
  const demo = LO.buildToday(LOData.build('demo', T), T);
  assert.ok(demo.overdue.length >= 2 && demo.today.length >= 3 && demo.quick.length >= 3 && demo.anytime.length >= 3 && demo.upcoming.length >= 2 && demo.done.length >= 2 && demo.snoozed.length === 1);
  assert.ok(LO.buildToday(LOData.build('many-overdue', T), T).overdue.length > 10);
  const allDone = LO.buildToday(LOData.build('all-done', T), T);
  assert.strictEqual(allDone.overdue.length + allDone.today.length, 0);
});
