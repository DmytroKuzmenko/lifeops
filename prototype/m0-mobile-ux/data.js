/*
 * Synthetic example data for the M0 prototype. Everything here is invented
 * (no personal data). Tasks carry `synthetic: true` and the UI labels them as demo data.
 * All dates are generated relative to the (simulated) "today" so the screens always look alive.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./domain.js'));
  else root.LOData = factory(root.LO);
})(typeof self !== 'undefined' ? self : this, function (LO) {
  'use strict';

  const SCENARIOS = [
    { id: 'demo', label: 'Demo catalog', hint: 'Mixed day: overdue, today, quick, anytime, upcoming, done, snoozed' },
    { id: 'empty', label: 'Fresh install (empty)', hint: 'First-run empty state' },
    { id: 'many-overdue', label: 'Many overdue (12+)', hint: 'Collapsed Overdue section' },
    { id: 'only-as-needed', label: 'Only as-needed tasks', hint: 'Nothing scheduled, only launchers' },
    { id: 'nothing-due', label: 'Nothing due today', hint: 'Only future / undated tasks' },
    { id: 'all-done', label: 'All done for today', hint: 'Everything due has been completed' },
  ];

  /** Tiny deterministic PRNG so history looks organic but is stable. */
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(scenario, T) {
    const state = LO.newState();
    const rand = rng(20261105);
    const keys = {};

    const task = (key, name, kind, o) => {
      const n = LO.nextSeq(state);
      const t = Object.assign({
        id: 't' + n, rec: n, name, aliases: [], is_favorite: false, kind,
        due_on: null, daily_target: null, interval_count: null, interval_unit: null, first_due_on: null,
        snoozed_until: null, archived_at: null, created_on: LO.addDays(T, -30), synthetic: true,
      }, o || {});
      state.tasks.push(t); keys[key] = t; return t;
    };
    const done = (key, daysAgo, time, note) => {
      const t = keys[key]; const n = LO.nextSeq(state);
      state.executions.push({
        id: 'e' + n, rec: n, task_id: t.id, task_name_snapshot: t.name, completed_on: LO.addDays(T, -daysAgo),
        time: time || null, note: note || null, deleted_at: null,
      });
    };
    const hhmm = (h, spread) => { const m = Math.floor(rand() * spread); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

    if (scenario === 'empty') return state;

    if (scenario === 'only-as-needed') {
      task('movie', 'Watch a movie', 'as_needed', { is_favorite: true });
      task('walk', 'Go for a walk', 'as_needed', { is_favorite: true });
      task('coffee', 'Coffee at the café', 'as_needed', { aliases: ['cafe'] });
      task('laundry', 'Do laundry', 'as_needed');
      task('call', 'Call a family member', 'as_needed');
      done('movie', 6, '21:10'); done('movie', 2, '20:40');
      done('walk', 0, '09:15'); done('walk', 1, '18:05'); done('walk', 3, '12:30');
      done('coffee', 1, '10:20'); done('laundry', 4, '08:30'); done('call', 5, '19:00');
      return state;
    }

    /* ----- daily ----- */
    task('teeth', 'Brush teeth', 'daily', { daily_target: 2, is_favorite: true });
    task('vitamins', 'Take vitamins', 'daily', { daily_target: 1, aliases: ['supplements'] });
    task('pushups', 'Pushups (3 sets)', 'daily', { daily_target: 3, aliases: ['push-ups'] }); // quantity workaround
    task('stretch', 'Stretch for 10 minutes', 'daily', { daily_target: 1 });
    for (let d = 1; d <= 20; d++) {
      if (rand() > 0.12) done('teeth', d, hhmm(7, 40));
      if (rand() > 0.12) done('teeth', d, hhmm(22, 40));
      if (rand() > 0.3) done('vitamins', d, hhmm(13, 50));
      if (rand() > 0.35) { done('pushups', d, hhmm(18, 30)); done('pushups', d, hhmm(18, 55)); done('pushups', d, hhmm(19, 20)); }
      if (rand() > 0.45) done('stretch', d, hhmm(8, 50));
    }
    done('teeth', 0, '07:42');
    done('pushups', 0, '07:55');
    done('stretch', 0, '07:50');

    /* ----- interval (from actual completion, D-007) ----- */
    task('vacuum', 'Vacuum living room', 'interval', { interval_count: 1, interval_unit: 'week', is_favorite: true, first_due_on: LO.addDays(T, -40) });
    task('bathroom', 'Clean bathroom', 'interval', { interval_count: 2, interval_unit: 'week', first_due_on: LO.addDays(T, -40) });
    task('plants', 'Water the plants', 'interval', { interval_count: 3, interval_unit: 'day', first_due_on: LO.addDays(T, -20) });
    task('linen', 'Change bed linen', 'interval', { interval_count: 2, interval_unit: 'week', aliases: ['sheets', 'bedding'], first_due_on: LO.addDays(T, -40) });
    task('toothbrush', 'Replace toothbrush', 'interval', { interval_count: 3, interval_unit: 'month', first_due_on: LO.addDays(T, -100) });
    task('recycling', 'Take out recycling', 'interval', { interval_count: 1, interval_unit: 'week', first_due_on: LO.addDays(T, -20) });
    task('freezer', 'Defrost freezer', 'interval', { interval_count: 1, interval_unit: 'month', first_due_on: LO.addDays(T, -60), snoozed_until: LO.addDays(T, 3) });
    task('kettle', 'Descale kettle', 'interval', { interval_count: 2, interval_unit: 'month', first_due_on: LO.addDays(T, -60) });
    done('vacuum', 24, '17:10'); done('vacuum', 16, '11:30'); done('vacuum', 9, '10:05');
    done('bathroom', 31, '16:00'); done('bathroom', 17, '15:20');
    done('plants', 12, '09:00'); done('plants', 9, '09:10'); done('plants', 6, '08:55'); done('plants', 3, '09:05', 'Gave the fern extra water');
    done('linen', 23, '12:00'); done('linen', 9, '12:40');
    const tbLast = LO.addMonths(LO.addDays(T, 4), -3); // due in ~4 days
    {
      const t = keys.toothbrush; const n = LO.nextSeq(state);
      state.executions.push({ id: 'e' + n, rec: n, task_id: t.id, task_name_snapshot: t.name, completed_on: tbLast, time: '21:30', note: null, deleted_at: null });
    }
    done('recycling', 14, '19:30'); done('recycling', 7, '19:10'); done('recycling', 0, '08:20');
    done('freezer', 40, '14:00');
    done('kettle', 20, '18:20');

    /* ----- one-off ----- */
    task('bill', 'Pay electricity bill', 'one_off', { due_on: LO.addDays(T, -2), created_on: LO.addDays(T, -9) });
    task('parcel', 'Return parcel to the post office', 'one_off', { due_on: T, created_on: LO.addDays(T, -4) });
    task('library', 'Renew library card', 'one_off', { due_on: LO.addDays(T, 3), created_on: LO.addDays(T, -6) });
    task('trip', 'Plan summer trip', 'one_off', { due_on: LO.addDays(T, 30), created_on: LO.addDays(T, -10) });
    task('boarding', 'Print boarding passes', 'one_off', { due_on: LO.addDays(T, -4), created_on: LO.addDays(T, -8) });
    task('dentist', 'Book dentist appointment', 'one_off', { created_on: LO.addDays(T, -3) });
    task('friend', 'Call a friend', 'one_off', { created_on: LO.addDays(T, -2) });
    task('photos', 'Sort and label the old photo boxes from the attic, then back up all of the scans to the external drive', 'one_off', { created_on: LO.addDays(T, -1) }); // long-name edge case
    done('boarding', 4, '20:15');

    /* ----- as-needed ----- */
    task('movie', 'Watch a movie', 'as_needed', { is_favorite: true });
    task('walk', 'Go for a walk', 'as_needed', { is_favorite: true });
    task('coffee', 'Coffee at the café', 'as_needed', { aliases: ['cafe'] });
    task('laundry', 'Do laundry', 'as_needed');
    task('shopping', 'Grocery shopping', 'as_needed');
    done('movie', 6, '21:10'); done('movie', 2, '20:40');
    done('walk', 0, '09:15'); done('walk', 1, '18:05'); done('walk', 3, '12:30'); done('walk', 5, '17:45');
    done('coffee', 1, '10:20'); done('coffee', 4, '10:05');
    done('laundry', 4, '08:30'); done('shopping', 2, '17:00');

    /* ----- archived ----- */
    task('gym', 'Old gym routine', 'daily', { daily_target: 1, archived_at: LO.addDays(T, -12) });
    for (let d = 14; d < 30; d += 2) done('gym', d, '07:00');

    if (scenario === 'many-overdue') {
      const names = ['Wipe kitchen shelves', 'Clean the oven', 'Wash windows', 'Dust bookshelves', 'Rotate mattress', 'Clean the fridge',
        'Wash curtains', 'Sort cables drawer', 'Sweep the balcony', 'Polish shoes', 'Empty vacuum bag', 'Clean washing machine', 'Wipe door handles'];
      names.forEach((n, i) => {
        const key = 'ov' + i;
        task(key, n, 'interval', { interval_count: 1 + (i % 3), interval_unit: i % 2 ? 'week' : 'month', first_due_on: LO.addDays(T, -60) });
        const t = keys[key]; const n2 = LO.nextSeq(state);
        const last = LO.addInterval(LO.addDays(T, -(2 + i * 2)), -t.interval_count, t.interval_unit);
        state.executions.push({ id: 'e' + n2, rec: n2, task_id: t.id, task_name_snapshot: t.name, completed_on: last, time: null, note: null, deleted_at: null });
      });
    }

    if (scenario === 'nothing-due') {
      const keep = new Set(['movie', 'walk', 'coffee', 'laundry', 'shopping', 'dentist', 'friend', 'library', 'kettle', 'linen', 'trip', 'gym']);
      const ids = new Set(Object.keys(keys).filter((k) => keep.has(k)).map((k) => keys[k].id));
      state.tasks = state.tasks.filter((t) => ids.has(t.id));
      state.executions = state.executions.filter((e) => ids.has(e.task_id));
      state.executions = state.executions.filter((e) => e.completed_on !== T);
    }

    if (scenario === 'all-done') {
      const b = LO.buildToday(state, T);
      for (const s of b.overdue.concat(b.today)) {
        const times = s.kind === 'daily' ? s.target - s.progress : 1;
        for (let i = 0; i < times; i++) LO.completeTask(state, s.id, { date: T, time: '12:' + String(10 + i * 7) }, T);
      }
    }
    return state;
  }

  return { SCENARIOS, build };
});
