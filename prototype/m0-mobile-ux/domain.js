/*
 * LifeOps M0 prototype — pure domain logic (no DOM, no storage).
 * Throwaway prototype code: it follows docs/M1_FUNCTIONAL_SPEC.md (PROPOSAL, PR #1)
 * but is NOT production code and does not decide the future technology stack.
 *
 * Works in the browser (global `LO`) and in Node (module.exports) so that a few
 * focused tests can protect the recurrence / placement rules.
 *
 * Dates are 'YYYY-MM-DD' strings (calendar dates, no time zones). Derived state
 * (due date, overdue, progress, done-today) is never stored; it is computed here.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LO = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- dates ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function parse(s) { const p = s.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function toDate(s) { const p = parse(s); return new Date(Date.UTC(p.y, p.m - 1, p.d)); }
  function fromDate(dt) { return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); }
  function isDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    return fromDate(toDate(s)) === s;
  }
  function addDays(s, n) { const dt = toDate(s); dt.setUTCDate(dt.getUTCDate() + n); return fromDate(dt); }
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); } // m = 1..12
  /** Calendar months, clamped to the last day of the target month, no memory (spec §C). */
  function addMonths(s, n) {
    const p = parse(s);
    const t = p.y * 12 + (p.m - 1) + n;
    const ny = Math.floor(t / 12);
    const nm = t - ny * 12 + 1;
    return toISO(ny, nm, Math.min(p.d, daysInMonth(ny, nm)));
  }
  function addInterval(s, count, unit) {
    if (unit === 'week') return addDays(s, count * 7);
    if (unit === 'month') return addMonths(s, count);
    return addDays(s, count);
  }
  function diffDays(a, b) { return Math.round((toDate(a) - toDate(b)) / 86400000); }
  function localToday(now) {
    const n = now || new Date();
    return toISO(n.getFullYear(), n.getMonth() + 1, n.getDate());
  }
  function fmtShort(s) { const dt = toDate(s); return `${DOW[dt.getUTCDay()]} ${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}`; }
  function fmtLong(s) { const dt = toDate(s); return `${DOW_LONG[dt.getUTCDay()]} ${dt.getUTCDate()} ${MON_LONG[dt.getUTCMonth()]}`; }
  function relDay(s, T) {
    const d = diffDays(s, T);
    if (d === 0) return 'Today';
    if (d === 1) return 'Tomorrow';
    if (d === -1) return 'Yesterday';
    return fmtShort(s);
  }
  function plural(n, w) { return `${n} ${w}${n === 1 ? '' : 's'}`; }
  function ago(last, T) {
    const d = diffDays(T, last);
    if (d <= 0) return 'today';
    if (d === 1) return 'yesterday';
    return `${d} days ago`;
  }

  /* ---------- text ---------- */
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  /* ---------- state helpers ---------- */
  function newState() {
    return { tasks: [], executions: [], settings: { upcoming_horizon_days: 7 }, seq: 0 };
  }
  function nextSeq(state) { state.seq += 1; return state.seq; }
  function taskById(state, id) { return state.tasks.find((t) => t.id === id) || null; }
  function liveFor(state, id) { return state.executions.filter((e) => e.task_id === id && !e.deleted_at); }
  function indexLive(state) {
    const m = new Map();
    for (const e of state.executions) {
      if (e.deleted_at) continue;
      let a = m.get(e.task_id);
      if (!a) { a = []; m.set(e.task_id, a); }
      a.push(e);
    }
    return m;
  }
  /** completed_on desc, then time desc (missing last), then recording order desc. */
  function cmpExecDesc(a, b) {
    if (a.completed_on !== b.completed_on) return a.completed_on < b.completed_on ? 1 : -1;
    const ta = a.time || '', tb = b.time || '';
    if (ta !== tb) { if (!ta) return 1; if (!tb) return -1; return ta < tb ? 1 : -1; }
    return b.rec - a.rec;
  }
  function lastDoneDate(execs) {
    let m = null;
    for (const e of execs) if (m === null || e.completed_on > m) m = e.completed_on;
    return m;
  }
  function isHidden(task, T) { return !!task.snoozed_until && T < task.snoozed_until; }

  /** Next due date from facts (spec §C). Null for daily / as_needed / undated one-offs. */
  function dueOnFor(task, execs) {
    if (task.kind === 'one_off') return task.due_on || null;
    if (task.kind === 'interval') {
      const last = lastDoneDate(execs);
      return last ? addInterval(last, task.interval_count, task.interval_unit) : task.first_due_on;
    }
    return null;
  }

  /**
   * Derived status of one task for date T.
   * section: overdue | today | upcoming | later | anytime | snoozed | done | completed | asneeded | archived
   */
  function statusOf(state, task, T, execsArg) {
    const L = execsArg || liveFor(state, task.id);
    const H = state.settings.upcoming_horizon_days;
    const last = lastDoneDate(L);
    const countToday = L.filter((e) => e.completed_on === T).length;
    const hidden = isHidden(task, T);
    const st = {
      task, id: task.id, kind: task.kind, last, countToday, hidden, count: L.length,
      due: null, lateness: 0, daysUntil: null, progress: 0, target: 1, satisfied: false, section: 'none',
    };
    if (task.archived_at) { st.section = 'archived'; return st; }

    const place = (due) => {
      st.due = due;
      if (due) st.daysUntil = diffDays(due, T);
      if (hidden) { st.section = 'snoozed'; if (due && due < T) st.lateness = diffDays(T, due); return; }
      if (!due) { st.section = 'anytime'; return; }
      if (due < T) { st.section = 'overdue'; st.lateness = diffDays(T, due); }
      else if (due === T) st.section = 'today';
      else if (due <= addDays(T, H)) st.section = 'upcoming';
      else st.section = 'later';
    };

    if (task.kind === 'one_off') {
      const done = L.length > 0;
      st.due = task.due_on || null;
      if (done) { st.satisfied = true; st.section = countToday > 0 ? 'done' : 'completed'; if (st.due) st.daysUntil = diffDays(st.due, T); }
      else place(task.due_on || null);
    } else if (task.kind === 'daily') {
      st.target = task.daily_target || 1;
      st.progress = countToday;
      st.satisfied = countToday >= st.target;
      st.section = st.satisfied ? 'done' : hidden ? 'snoozed' : 'today';
    } else if (task.kind === 'interval') {
      const due = dueOnFor(task, L);
      st.due = due;
      if (countToday > 0) { st.satisfied = true; st.section = 'done'; st.daysUntil = diffDays(due, T); }
      else place(due);
    } else {
      st.section = 'asneeded';
    }
    return st;
  }

  function scheduleText(task) {
    if (task.kind === 'daily') return task.daily_target > 1 ? `Daily · ${task.daily_target}×` : 'Daily';
    if (task.kind === 'interval') {
      const n = task.interval_count;
      return `Every ${n === 1 ? task.interval_unit : n + ' ' + task.interval_unit + 's'}`;
    }
    if (task.kind === 'as_needed') return 'As needed';
    return 'Once';
  }
  function kindWord(task) {
    return { one_off: 'One-off', daily: 'Daily', interval: 'Repeats', as_needed: 'As needed' }[task.kind];
  }

  /** Human text. Status never relies on colour alone (spec §D): tone is only a styling hint. */
  function describe(st, T) {
    const t = st.task;
    let label = '', tone = 'muted';
    switch (st.section) {
      case 'archived': label = 'Archived'; break;
      case 'overdue': label = `Overdue ${plural(st.lateness, 'day')}`; tone = 'overdue'; break;
      case 'today':
        label = st.kind === 'daily' && st.target > 1 ? `${st.progress}/${st.target} today` : 'Today';
        tone = 'today'; break;
      case 'upcoming': label = st.daysUntil === 1 ? 'Due tomorrow' : `Due in ${st.daysUntil} days`; tone = 'upcoming'; break;
      case 'later': label = `Due in ${st.daysUntil} days`; break;
      case 'anytime': label = 'No due date'; break;
      case 'snoozed': label = `Snoozed until ${fmtShort(t.snoozed_until)}`; tone = 'snoozed'; break;
      case 'done':
        label = st.kind === 'daily' && st.target > 1 ? `${st.progress}/${st.target} today` : 'Done today';
        tone = 'done'; break;
      case 'completed': label = `Done ${relDay(st.last, T).toLowerCase()}`; tone = 'done'; break;
      case 'asneeded': label = st.countToday ? `×${st.countToday} today` : 'As needed'; tone = st.countToday ? 'done' : 'muted'; break;
      default: label = '';
    }
    const bits = [];
    if (t.kind === 'as_needed') {
      if (st.countToday) bits.push('As needed');
      else if (st.last) bits.push(`last ${ago(st.last, T)}`);
      else bits.push('never done');
    } else {
      if (t.kind !== 'one_off' || (st.section !== 'completed' && st.section !== 'done')) bits.push(scheduleText(t));
      if (t.kind === 'one_off' && t.due_on && ['overdue', 'upcoming', 'later', 'snoozed'].includes(st.section)) bits.push(`due ${fmtShort(t.due_on)}`);
      if (t.kind === 'interval' && st.section === 'later') bits.push(`due ${fmtShort(st.due)}`);
      else if (t.kind === 'interval' && st.last && st.countToday === 0) bits.push(`last ${ago(st.last, T)}`);
      if (st.section === 'snoozed' && st.lateness > 0) bits.push(`overdue ${plural(st.lateness, 'day')}`);
    }
    return { label, tone, meta: bits.join(' · ') };
  }

  /* ---------- Today ---------- */
  const byFavName = (a, b) =>
    (b.task.is_favorite ? 1 : 0) - (a.task.is_favorite ? 1 : 0) || a.task.name.localeCompare(b.task.name);
  const byDue = (a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : byFavName(a, b));

  /**
   * Placement precedence (spec §D, a task appears once):
   * Overdue > Today > Done today > Anytime > Upcoming > Quick.
   */
  function buildToday(state, T, quickLimit) {
    const idx = indexLive(state);
    const sts = state.tasks.map((t) => statusOf(state, t, T, idx.get(t.id) || []));
    const b = { overdue: [], today: [], done: [], anytime: [], upcoming: [], snoozed: [], quick: [], all: sts };
    const eligible = [];
    for (const s of sts) {
      switch (s.section) {
        case 'overdue': b.overdue.push(s); break;
        case 'today': b.today.push(s); break;
        case 'done': if (s.kind !== 'as_needed') b.done.push(s); break;
        case 'anytime': b.anytime.push(s); break;
        case 'upcoming': b.upcoming.push(s); break;
        case 'snoozed': b.snoozed.push(s); break;
        case 'asneeded': case 'later': eligible.push(s); break;
        default: break;
      }
    }
    b.overdue.sort(byDue);
    b.upcoming.sort(byDue);
    b.today.sort(byFavName);
    b.done.sort(byFavName);
    b.anytime.sort((a, c) => c.task.rec - a.task.rec);
    b.snoozed.sort((a, c) => (a.task.snoozed_until < c.task.snoozed_until ? -1 : 1));
    const favs = eligible.filter((s) => s.task.is_favorite).sort(byFavName);
    const recents = eligible
      .filter((s) => !s.task.is_favorite && s.last)
      .sort((a, c) => cmpExecDesc(latestExec(idx.get(a.id)), latestExec(idx.get(c.id))));
    b.quick = favs.concat(recents).slice(0, quickLimit || 8);
    return b;
  }
  function latestExec(execs) { return execs.slice().sort(cmpExecDesc)[0]; }

  /** Most recently completed, non-archived tasks (the empty-search state). */
  function recents(state, T, limit) {
    const idx = indexLive(state);
    return state.tasks
      .filter((t) => !t.archived_at && (idx.get(t.id) || []).length)
      .map((t) => statusOf(state, t, T, idx.get(t.id)))
      .sort((a, c) => cmpExecDesc(latestExec(idx.get(a.id)), latestExec(idx.get(c.id))))
      .slice(0, limit || 8);
  }

  /* ---------- search ---------- */
  function matchTier(task, nq) {
    const name = norm(task.name);
    if (name === nq) return { tier: 0 };
    if (name.startsWith(nq)) return { tier: 1 };
    if (name.includes(' ' + nq)) return { tier: 2 };
    if (name.includes(nq)) return { tier: 3 };
    let best = null;
    for (const raw of task.aliases || []) {
      const a = norm(raw);
      let tr = null;
      if (a === nq) tr = 4; else if (a.startsWith(nq)) tr = 5; else if (a.includes(nq)) tr = 6;
      if (tr !== null && (best === null || tr < best.tier)) best = { tier: tr, alias: raw };
    }
    return best;
  }
  /** Ranking per spec SE-3; archived tasks are never returned. */
  function search(state, query, T) {
    const nq = norm(query);
    if (!nq) return { mode: 'recents', results: recents(state, T, 8).map((s) => ({ st: s })), canCreate: false };
    const idx = indexLive(state);
    const out = [];
    let exact = false;
    for (const t of state.tasks) {
      if (t.archived_at) continue;
      if (norm(t.name) === nq) exact = true;
      const m = matchTier(t, nq);
      if (!m) continue;
      const L = idx.get(t.id) || [];
      const last = lastDoneDate(L);
      out.push({ st: statusOf(state, t, T, L), tier: m.tier, alias: m.alias || null, last: last || '' });
    }
    out.sort((a, c) =>
      a.tier - c.tier ||
      (c.st.task.is_favorite ? 1 : 0) - (a.st.task.is_favorite ? 1 : 0) ||
      (a.last < c.last ? 1 : a.last > c.last ? -1 : 0) ||
      a.st.task.name.localeCompare(c.st.task.name));
    return { mode: 'query', results: out, canCreate: !exact };
  }

  /* ---------- task drafts (create / edit form) ---------- */
  function blankDraft() {
    return { name: '', kind: 'one_off', due: 'none', duePick: '', dailyTarget: 1, count: 1, unit: 'week', first: 'today', firstPick: '', fav: false, aliases: '' };
  }
  function taskToDraft(task, T) {
    const d = blankDraft();
    d.name = task.name; d.kind = task.kind; d.fav = !!task.is_favorite; d.aliases = (task.aliases || []).join(', ');
    if (task.kind === 'one_off') {
      if (!task.due_on) d.due = 'none';
      else if (task.due_on === T) d.due = 'today';
      else if (task.due_on === addDays(T, 1)) d.due = 'tomorrow';
      else { d.due = 'pick'; d.duePick = task.due_on; }
    }
    if (task.kind === 'daily') d.dailyTarget = task.daily_target;
    if (task.kind === 'interval') {
      d.count = task.interval_count; d.unit = task.interval_unit;
      if (task.first_due_on === T) d.first = 'today';
      else if (task.first_due_on === addDays(T, 1)) d.first = 'tomorrow';
      else { d.first = 'pick'; d.firstPick = task.first_due_on; }
    }
    return d;
  }
  function parseAliases(s) {
    const seen = new Set(); const out = [];
    for (const part of String(s || '').split(',')) {
      const a = part.trim().slice(0, 40);
      if (a && !seen.has(norm(a))) { seen.add(norm(a)); out.push(a); }
      if (out.length >= 10) break;
    }
    return out;
  }
  function chosenDate(choice, pick, T) {
    if (choice === 'today') return T;
    if (choice === 'tomorrow') return addDays(T, 1);
    if (choice === 'pick') return pick || null;
    return null;
  }
  /** Returns {errors, dup}. A duplicate name is a non-blocking warning (CR-2). */
  function validateDraft(state, d, editingId, T) {
    const errors = {};
    const name = d.name.trim();
    if (!name) errors.name = 'Enter a name';
    else if (name.length > 100) errors.name = 'Max 100 characters';
    if (d.kind === 'one_off' && d.due === 'pick' && !isDate(d.duePick)) errors.duePick = 'Pick a date';
    if (d.kind === 'interval') {
      const c = Number(d.count);
      if (!Number.isInteger(c) || c < 1 || c > 365) errors.count = 'Use 1–365';
      if (d.first === 'pick' && !isDate(d.firstPick)) errors.firstPick = 'Pick a date';
    }
    if (d.kind === 'daily') {
      const c = Number(d.dailyTarget);
      if (!Number.isInteger(c) || c < 1 || c > 20) errors.dailyTarget = 'Use 1–20';
    }
    const nn = norm(name);
    const dup = !!nn && state.tasks.some((t) => t.id !== editingId && !t.archived_at && norm(t.name) === nn);
    return { errors, dup, ok: Object.keys(errors).length === 0 };
  }
  function fieldsFromDraft(d, T) {
    const f = {
      name: d.name.trim(), aliases: parseAliases(d.aliases), is_favorite: !!d.fav, kind: d.kind,
      due_on: null, daily_target: null, interval_count: null, interval_unit: null, first_due_on: null,
    };
    if (d.kind === 'one_off') f.due_on = chosenDate(d.due, d.duePick, T);
    if (d.kind === 'daily') f.daily_target = Number(d.dailyTarget);
    if (d.kind === 'interval') {
      f.interval_count = Number(d.count); f.interval_unit = d.unit;
      f.first_due_on = chosenDate(d.first, d.firstPick, T) || T;
    }
    return f;
  }
  /** Next due date the edit form shows (current state, not history). */
  function previewDue(state, d, T, editingId) {
    if (d.kind !== 'interval') return null;
    const f = fieldsFromDraft(d, T);
    if (!(f.interval_count >= 1)) return null;
    const L = editingId ? liveFor(state, editingId) : [];
    const last = lastDoneDate(L);
    return { due: last ? addInterval(last, f.interval_count, f.interval_unit) : f.first_due_on, last };
  }

  /* ---------- mutations (callers snapshot first, so Undo is exact) ---------- */
  function createTask(state, d, T) {
    const f = fieldsFromDraft(d, T);
    const n = nextSeq(state);
    const task = Object.assign({ id: 't' + n, rec: n, snoozed_until: null, archived_at: null, created_on: T, synthetic: false }, f);
    state.tasks.push(task);
    return task;
  }
  function updateTask(state, id, d, T) {
    const task = taskById(state, id);
    Object.assign(task, fieldsFromDraft(d, T)); // executions are never touched (invariant 5)
    if (task.kind === 'as_needed') task.snoozed_until = null;
    return task;
  }
  function completeTask(state, id, opts, T) {
    const task = taskById(state, id);
    if (!task) throw new Error('no such task');
    if (task.archived_at) throw new Error('task is archived');
    const date = (opts && opts.date) || T;
    if (date > T) throw new Error('date in the future');
    const n = nextSeq(state);
    const e = {
      id: 'e' + n, rec: n, task_id: id, task_name_snapshot: task.name, completed_on: date,
      time: (opts && opts.time) || null, note: (opts && opts.note) || null, deleted_at: null,
    };
    state.executions.push(e);
    if (date === T && task.snoozed_until) task.snoozed_until = null; // SN-6
    return e;
  }
  function setSnooze(state, id, until, T) {
    if (!until || until <= T) throw new Error('snooze must end after today');
    const task = taskById(state, id);
    if (task.kind === 'as_needed') throw new Error('as-needed tasks cannot be snoozed');
    task.snoozed_until = until; // never touches due_on, progress or history
    return task;
  }
  function clearSnooze(state, id) { taskById(state, id).snoozed_until = null; }
  function setArchived(state, id, archived, T) { taskById(state, id).archived_at = archived ? T : null; }
  function deleteExecution(state, id, T) { state.executions.find((e) => e.id === id).deleted_at = T; }
  function restoreExecution(state, id) { state.executions.find((e) => e.id === id).deleted_at = null; }
  function updateExecution(state, id, f, T) {
    const e = state.executions.find((x) => x.id === id);
    if (f.completed_on > T) throw new Error('date in the future');
    e.completed_on = f.completed_on; e.time = f.time || null; e.note = f.note || null;
    if (f.task_id && f.task_id !== e.task_id) {
      e.task_id = f.task_id; e.task_name_snapshot = taskById(state, f.task_id).name;
    }
    return e; // rec (recording order) never changes
  }

  /** Can an extra / backdated completion be added? (AD-3) */
  function canAddCompletion(st) {
    if (st.task.archived_at) return false;
    if (st.kind === 'one_off' && st.count > 0) return false;
    return true;
  }

  return {
    addDays, addMonths, addInterval, diffDays, localToday, isDate, fmtShort, fmtLong, relDay, plural, ago, norm,
    newState, nextSeq, taskById, liveFor, indexLive, cmpExecDesc, lastDoneDate, dueOnFor, statusOf, describe, scheduleText, kindWord,
    buildToday, recents, search, blankDraft, taskToDraft, validateDraft, fieldsFromDraft, previewDue, parseAliases,
    createTask, updateTask, completeTask, setSnooze, clearSnooze, setArchived, deleteExecution, restoreExecution, updateExecution,
    canAddCompletion, latestExec, byFavName,
  };
});
