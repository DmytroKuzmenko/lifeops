/* LifeOps M0 prototype — actions, event wiring, start-up. Throwaway prototype code. */
(function () {
  'use strict';
  const P = window.P, LO = P.LO, ui = P.ui, dev = P.dev, esc = P.esc, $ = P.$;
  const S = () => P.state;
  const A = {}; // data-action handlers

  /* ---------------------------------------------------------------- helpers */
  const short = (n) => (n.length > 38 ? n.slice(0, 37) + '…' : n);
  const topEntry = () => ui.stack[ui.stack.length - 1] || null;
  const topIsSheet = () => !!topEntry() && topEntry().t === 'sheet';
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const lastTap = {};
  const debounce = (key) => { const n = Date.now(); if (lastTap[key] && n - lastTap[key] < 600) return false; lastTap[key] = n; return true; }; // 600 ms (spec §D)
  const statusOf = (id) => { const t = LO.taskById(S(), id); return t ? LO.statusOf(S(), t, ui.T) : null; };
  const nameOf = (id) => { const t = LO.taskById(S(), id); return t ? t.name : ''; };

  /** Open a sheet; replaces a sheet that is already on top (no stacking of sheets). */
  function openSheet(entry) {
    entry.t = 'sheet';
    if (topIsSheet()) P.replaceTop(entry);
    else { ui.returnFocus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fid || ui.returnFocus : ui.returnFocus; P.push(entry); }
  }
  /** Undo = restore the snapshot taken before the action (exact previous state, incl. snooze). */
  function undoer(snap) {
    return () => { P.restoreSnapshot(snap); ui.sticky = {}; P.persistNow(); P.renderAll(); };
  }
  function closeSheet() { if (topIsSheet()) P.pop(); }

  /* ---------------------------------------------------------------- completing */
  function doComplete(id, path) {
    if (!ui.stack.length && ui.tab === 'today') P.stickyFor(id);
    const name = nameOf(id);
    const r = P.commit((s) => LO.completeTask(s, id, { date: ui.T, time: nowHM() }, ui.T), { retry: () => doComplete(id, path) });
    if (!r.ok) { delete ui.sticky[id]; P.renderAll(); return; }
    P.renderAll();
    P.showSnack(`Completed “${short(name)}”`, [
      { label: 'Undo', fn: undoer(r.snap) },
      { label: 'Note', fn: () => openSheet({ type: 'note', execId: r.value.id, text: '' }) },
    ]);
  }
  A.complete = (el) => {
    const id = el.dataset.id;
    if (!debounce('c:' + id)) return;
    const st = statusOf(id);
    if (!st || st.task.archived_at) return;
    if (st.satisfied && st.kind !== 'as_needed') {
      P.showSnack(st.kind === 'one_off' ? 'Already completed.' : 'Already done today. Open details to add another.', [], 3000);
      return;
    }
    doComplete(id, el.dataset.path);
  };
  A['complete-extra'] = (el) => { if (debounce('c:' + el.dataset.id)) doComplete(el.dataset.id, 'catalog'); };

  A.open = (el) => { ui.lastPath = el.dataset.path || 'catalog'; ui.returnFocus = el.dataset.fid || null; P.push({ t: 'detail', id: el.dataset.id }); };
  A.menu = (el) => { ui.returnFocus = el.dataset.fid || null; openSheet({ type: 'menu', id: el.dataset.id }); };
  A.back = () => P.pop();
  A['sheet-dismiss'] = () => closeSheet();

  /* ---------------------------------------------------------------- menu actions */
  const fromMenu = (el) => el && el.dataset && el.dataset.from === 'menu';
  const afterAction = (el) => { if (fromMenu(el)) closeSheet(); };
  const menuOpen = A.open;
  A.open = (el) => {
    if (fromMenu(el)) { ui.lastPath = 'catalog'; P.replaceTop({ t: 'detail', id: el.dataset.id }); return; }
    menuOpen(el);
  };
  A['toggle-fav'] = (el) => {
    const id = el.dataset.id;
    const r = P.commit((s) => { const t = LO.taskById(s, id); t.is_favorite = !t.is_favorite; }, { retry: () => A['toggle-fav'](el) });
    if (r.ok) { afterAction(el); P.renderAll(); }
  };
  A.archive = (el) => {
    const id = el.dataset.id, name = nameOf(id);
    const r = P.commit((s) => LO.setArchived(s, id, true, ui.T), { retry: () => A.archive(el) });
    if (!r.ok) return;
    afterAction(el); P.renderAll();
    P.showSnack(`Archived “${short(name)}”`, [{ label: 'Undo', fn: undoer(r.snap) }]);
  };
  A['restore-task'] = (el) => {
    const id = el.dataset.id, name = nameOf(id);
    const r = P.commit((s) => LO.setArchived(s, id, false, ui.T), { retry: () => A['restore-task'](el) });
    if (!r.ok) return;
    afterAction(el); P.renderAll();
    P.showSnack(`Restored “${short(name)}”`, [{ label: 'Undo', fn: undoer(r.snap) }]);
  };
  A.unsnooze = (el) => {
    const id = el.dataset.id;
    const r = P.commit((s) => LO.clearSnooze(s, id), { retry: () => A.unsnooze(el) });
    if (!r.ok) return;
    afterAction(el); P.renderAll();
    P.showSnack('Unsnoozed', [{ label: 'Undo', fn: undoer(r.snap) }]);
  };

  /* ---------------------------------------------------------------- snooze */
  A.snooze = (el) => openSheet({ type: 'snooze', id: el.dataset.id, picking: false, pickVal: '', err: '' });
  function doSnooze(id, date) {
    const r = P.commit((s) => LO.setSnooze(s, id, date, ui.T), { retry: () => doSnooze(id, date) });
    closeSheet();
    if (!r.ok) return;
    P.renderAll();
    P.showSnack(`Snoozed until ${LO.fmtShort(date)}`, [{ label: 'Undo', fn: undoer(r.snap) }]);
  }
  A['snooze-set'] = (el) => doSnooze(el.dataset.id, el.dataset.date);
  A['snooze-pick'] = () => { const e = topEntry(); e.picking = true; P.renderSheet(true); };
  A['snooze-pick-save'] = (el) => {
    const e = topEntry();
    if (!LO.isDate(e.pickVal) || e.pickVal <= ui.T) {
      e.err = LO.isDate(e.pickVal) ? 'Pick a day after today.' : 'Choose a date.';
      const n = document.getElementById('snoozeErr'); if (n) n.textContent = e.err;
      return;
    }
    doSnooze(el.dataset.id, e.pickVal);
  };

  /* ---------------------------------------------------------------- create / edit task */
  const hasDraftContent = (d) => !!(d.name || d.aliases || d.kind !== 'one_off' || d.due !== 'none' || d.fav);
  A['new-task'] = () => {
    const had = ui.draft && hasDraftContent(ui.draft);
    if (!ui.draft) ui.draft = LO.blankDraft();
    openSheet({ type: 'task', mode: 'create', draft: ui.draft, draftRestored: !!had, err: '' });
  };
  A['create-from-search'] = () => {
    ui.draft = Object.assign(LO.blankDraft(), { name: ui.searchQ.trim() }); // CR-6
    openSheet({ type: 'task', mode: 'create', draft: ui.draft, err: '' });
  };
  A['draft-clear'] = () => { ui.draft = LO.blankDraft(); const e = topEntry(); e.draft = ui.draft; e.draftRestored = false; P.renderSheet(true); };
  A['edit-task'] = (el) => {
    const t = LO.taskById(S(), el.dataset.id);
    openSheet({ type: 'task', mode: 'edit', id: t.id, draft: LO.taskToDraft(t, ui.T), err: '' });
  };
  function rerenderSheetKeepFocus() {
    const fid = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fid : null;
    P.renderSheet(true);
    if (fid) P.focusFid(fid);
  }
  A['draft-set'] = (el) => {
    const e = topEntry(); const k = el.dataset.key, v = el.dataset.val;
    e.draft[k] = v;
    if (k === 'due' && v === 'pick') e.touchedDue = false;
    rerenderSheetKeepFocus();
  };
  A['draft-fav'] = () => { const e = topEntry(); e.draft.fav = !e.draft.fav; rerenderSheetKeepFocus(); };
  A.step = (el) => {
    const e = topEntry(); const k = el.dataset.key; const delta = Number(el.dataset.delta);
    e.draft[k] = Math.max(1, Math.min(20, Number(e.draft[k]) + delta));
    const n = document.getElementById('targetVal'); if (n) n.textContent = e.draft[k];
  };
  function sectionLabel(st) {
    return { overdue: 'Overdue', today: 'Today', anytime: 'Anytime', upcoming: 'Upcoming' }[st.section] || (st.section === 'asneeded' && st.task.is_favorite ? 'Quick' : 'Tasks');
  }
  A['save-task'] = () => {
    const e = topEntry();
    const editing = e.mode === 'edit';
    const v = LO.validateDraft(S(), e.draft, editing ? e.id : null, ui.T);
    if (!v.ok) { e.touchedName = e.touchedDue = e.touchedFirst = true; P.updateTaskSheetLive(); return; }
    if (!debounce('save-task')) return;
    const r = P.commit((s) => (editing ? LO.updateTask(s, e.id, e.draft, ui.T) : LO.createTask(s, e.draft, ui.T)), { inline: true });
    if (!r.ok) { e.err = r.error; const n = document.getElementById('saveErr'); if (n) n.textContent = e.err; return; } // sheet stays open (CR-5)
    const task = r.value;
    if (!editing) { ui.draft = null; P.popAll(); } else closeSheet();
    ui.highlight = task.id;
    clearTimeout(P._hl); P._hl = setTimeout(() => { ui.highlight = null; }, 2600);
    P.renderAll();
    const st = statusOf(task.id);
    const actions = [{ label: 'Undo', fn: () => { r.snap && undoer(r.snap)(); ui.highlight = null; } }];
    if (!editing) actions.unshift({ label: 'Show', fn: () => showTask(task.id) });
    P.showSnack(editing ? `Saved “${short(task.name)}”` : `Added to ${sectionLabel(st)}`, actions);
  };
  function showTask(id) {
    P.popAll();
    ui.tab = 'today'; ui.sticky = {}; ui.highlight = id;
    clearTimeout(P._hl); P._hl = setTimeout(() => { ui.highlight = null; }, 2600);
    P.renderAll();
    const row = document.querySelector(`#screen [data-task-row="${id}"]`);
    if (row) row.scrollIntoView({ block: 'center' });
    else { ui.tab = 'tasks'; ui.filter = 'open'; P.renderAll(); const r2 = document.querySelector(`#screen [data-task-row="${id}"]`); if (r2) r2.scrollIntoView({ block: 'center' }); }
  }

  /* ---------------------------------------------------------------- completions: add / edit / delete / note */
  A['add-completion'] = (el) => {
    const id = el && el.dataset ? el.dataset.id : null;
    let taskId = id;
    const eligible = S().tasks.filter((t) => !t.archived_at && !(t.kind === 'one_off' && LO.liveFor(S(), t.id).length)).sort((a, b) => a.name.localeCompare(b.name));
    if (!taskId) taskId = ui.histTask && eligible.some((t) => t.id === ui.histTask) ? ui.histTask : eligible[0] && eligible[0].id;
    if (!taskId) { P.showSnack('Create a task first.', [], 2500); return; }
    openSheet({ type: 'completion', mode: 'add', pickTask: !id, form: { taskId, date: ui.T, time: '', note: '' }, err: '' });
  };
  A['edit-exec'] = (el) => {
    const x = S().executions.find((e) => e.id === el.dataset.id);
    openSheet({ type: 'completion', mode: 'edit', execId: x.id, form: { taskId: x.task_id, date: x.completed_on, time: x.time || '', note: x.note || '' }, err: '' });
  };
  A['c-date'] = (el) => { const e = topEntry(); e.form.date = el.dataset.date; rerenderSheetKeepFocus(); };
  A['save-completion'] = () => {
    const e = topEntry(), f = e.form;
    if (!LO.isDate(f.date) || f.date > ui.T) { P.updateCompletionLive(); return; }
    if (!debounce('save-completion')) return;
    const r = P.commit((s) => (e.mode === 'edit'
      ? LO.updateExecution(s, e.execId, { completed_on: f.date, time: f.time, note: f.note, task_id: f.taskId }, ui.T)
      : LO.completeTask(s, f.taskId, { date: f.date, time: f.time, note: f.note }, ui.T)), { inline: true });
    if (!r.ok) { e.err = r.error; const n = document.getElementById('saveErr'); if (n) n.textContent = e.err; return; }
    closeSheet(); P.renderAll();
    P.showSnack(e.mode === 'edit' ? 'Completion updated' : `Completion added for ${LO.relDay(f.date, ui.T).toLowerCase() === 'today' ? 'today' : LO.relDay(f.date, ui.T)}`, [{ label: 'Undo', fn: undoer(r.snap) }]);
  };
  function doDeleteExec(id, inSheet) {
    const r = P.commit((s) => LO.deleteExecution(s, id, ui.T), { retry: () => doDeleteExec(id, inSheet) });
    if (inSheet) closeSheet();
    if (!r.ok) return;
    P.renderAll();
    P.showSnack('Completion deleted', [{ label: 'Undo', fn: undoer(r.snap) }]);
  }
  A['delete-exec'] = (el) => doDeleteExec(el.dataset.id, false);
  A['delete-exec-sheet'] = (el) => doDeleteExec(el.dataset.id, true);
  A['restore-exec'] = (el) => {
    const r = P.commit((s) => LO.restoreExecution(s, el.dataset.id), { retry: () => A['restore-exec'](el) });
    if (!r.ok) return;
    P.renderAll();
    P.showSnack('Completion restored', [{ label: 'Undo', fn: undoer(r.snap) }]);
  };
  A['save-note'] = () => {
    const e = topEntry();
    const text = e.text.trim();
    const r = P.commit((s) => { s.executions.find((x) => x.id === e.execId).note = text || null; }, { inline: true });
    if (!r.ok) return;
    closeSheet(); P.renderAll();
    P.showSnack('Note saved', [], 2000);
  };

  /* ---------------------------------------------------------------- navigation */
  A.tab = (el) => {
    const t = el.dataset.tab;
    ui.tab = t; ui.sticky = {};
    P.renderAll();
    $('#screen').scrollTop = 0;
  };
  A.search = () => { ui.searchQ = ''; ui.returnFocus = 'searchpill'; P.push({ t: 'search' }); };
  A['search-clear'] = () => { ui.searchQ = ''; const i = $('#searchInput'); if (i) { i.value = ''; i.focus(); } P.renderSearchResults(); };
  A['app-menu'] = () => { ui.returnFocus = 'appmenu'; openSheet({ type: 'appmenu' }); };
  A['open-settings'] = () => (topIsSheet() ? P.replaceTop({ t: 'settings' }) : P.push({ t: 'settings' }));
  A['open-dev'] = () => (topIsSheet() ? P.replaceTop({ t: 'dev' }) : P.push({ t: 'dev' }));
  A['show-snoozed'] = () => { ui.tab = 'tasks'; ui.filter = 'snoozed'; P.renderAll(); $('#screen').scrollTop = 0; };
  A.filter = (el) => { ui.filter = el.dataset.key; P.renderScreen(); };
  A.collapse = (el) => { const k = el.dataset.key; ui.collapsed[k] = !ui.collapsed[k]; P.renderScreen(); };
  A.expand = (el) => { const k = el.dataset.key; ui.expanded[k] = !ui.expanded[k]; P.renderScreen(); };
  A['dismiss-demo'] = () => { ui.demoNote = false; P.renderScreen(); };
  A['toggle-deleted'] = () => { ui.showDeleted = !ui.showDeleted; P.renderScreen(); };
  A['more-history'] = () => { ui.histLimit += 60; P.renderScreen(); };
  A['task-history'] = (el) => { ui.histTask = el.dataset.id; ui.tab = 'history'; P.popAll(); P.renderAll(); $('#screen').scrollTop = 0; };

  /* ---------------------------------------------------------------- banners & snackbar */
  A['banner-dismiss'] = () => { ui.banner = null; P.renderBanner(); };
  A['banner-retry'] = () => { const r = ui.banner && ui.banner.retry; ui.banner = null; P.renderBanner(); if (r) r(); };
  A.snack = (el) => {
    const a = ui.snack && ui.snack.actions[Number(el.dataset.i)];
    P.hideSnack();
    if (a) a.fn();
  };

  /* ---------------------------------------------------------------- settings + data stub */
  A.horizon = (el) => {
    const next = Math.max(0, Math.min(30, S().settings.upcoming_horizon_days + Number(el.dataset.delta)));
    const r = P.commit((s) => { s.settings.upcoming_horizon_days = next; });
    if (r.ok) P.renderAll();
  };
  A['export-json'] = () => {
    const data = { format: 'lifeops-m0-prototype-export', note: 'Prototype only. Not the M1 export format.', exported_at: new Date().toISOString(), simulated_today: ui.T, settings: S().settings, tasks: S().tasks, executions: S().executions };
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'lifeops-m0-prototype-export.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      P.showSnack('Export file created (prototype format)', [], 3000);
    } catch (e) { P.showSnack('Export is not available here.', [], 3000); }
  };
  function importDryRun(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let rep;
      try {
        const o = JSON.parse(String(reader.result));
        const tasks = Array.isArray(o.tasks) ? o.tasks : null, execs = Array.isArray(o.executions) ? o.executions : null;
        if (!tasks || !execs) rep = 'DRY RUN — refused: not a prototype export (tasks / executions missing). Nothing written.';
        else {
          const ids = new Set(tasks.map((t) => t.id).concat(S().tasks.map((t) => t.id)));
          const orphans = execs.filter((e) => !ids.has(e.task_id)).length;
          const have = new Set(S().tasks.map((t) => t.id));
          rep = `DRY RUN — nothing written.\nformat: ${o.format || '(none)'}\ntasks in file: ${tasks.length} (new: ${tasks.filter((t) => !have.has(t.id)).length})\nexecutions in file: ${execs.length}\norphan executions: ${orphans}${orphans ? ' → a real import would REFUSE this file (M1 spec IM-1)' : ''}`;
        }
      } catch (e) { rep = 'DRY RUN — refused: not valid JSON. Nothing written.'; }
      ui.importReport = rep; P.renderLayer(true);
    };
    reader.readAsText(file);
  }

  /* ---------------------------------------------------------------- developer tools */
  function setOffset(n, notice) {
    dev.offset = n; P.persistNow();
    if (!P.refreshDay(notice)) P.renderAll();
  }
  A.sim = (el) => setOffset(dev.offset + Number(el.dataset.days), false);
  A['sim-midnight'] = () => setOffset(dev.offset + 1, true);
  A['sim-reset'] = () => setOffset(0, false);
  A['load-scenario'] = (el) => {
    const id = el.dataset.id;
    P.state = window.LOData.build(id, ui.T);
    ui.scenario = id; ui.draft = null; ui.sticky = {}; ui.expanded = {}; ui.histTask = ''; ui.filter = 'open'; ui.demoNote = true; ui.importReport = '';
    P.popAll(); ui.tab = 'today'; P.persistNow(); P.hideSnack(); ui.banner = null;
    P.renderAll();
    const label = window.LOData.SCENARIOS.find((s) => s.id === id).label;
    P.showSnack(`Loaded: ${label}`, [], 2500);
  };
  A['toggle-fail'] = () => { dev.failSaves = !dev.failSaves; P.renderLayer(true); };
  A['show-recovery'] = () => { ui.recovery = true; renderRecovery(); };
  A['toggle-taps'] = () => { dev.tapCount = !dev.tapCount; P.renderTapChip(); P.renderLayer(true); };
  A['reset-taps'] = () => { dev.taps = 0; P.renderTapChip(); P.renderLayer(true); };
  A['clear-log'] = () => { dev.log = []; P.renderLayer(true); };
  A['copy-log'] = () => {
    const txt = JSON.stringify(dev.log, null, 1);
    const ok = () => P.showSnack('Event log copied', [], 2000);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => P.showSnack('Copy not available here.', [], 2500));
    else P.showSnack('Copy not available here.', [], 2500);
  };
  A['toggle-persist'] = () => {
    dev.persist = !dev.persist;
    if (dev.persist) P.persistNow(); else P.clearPersisted();
    P.renderLayer(true);
  };
  A.variant = (el) => {
    const k = el.dataset.key; dev.v[k] = k === 'x4' ? Number(el.dataset.val) : el.dataset.val;
    ui.sticky = {}; P.persistNow(); P.renderAll();
  };

  /* ---------------------------------------------------------------- startup recovery (illustrative) */
  function renderRecovery() {
    const host = $('#recoveryHost');
    if (!ui.recovery) { host.innerHTML = ''; return; }
    host.innerHTML = `<div class="recovery" role="alertdialog" aria-labelledby="rt"><div style="font-size:2.4rem" aria-hidden="true">⚠️</div><h1 id="rt" tabindex="-1">LifeOps can’t open its data</h1>
      <p>This is an illustrative screen. A real app would say what failed (storage unavailable, newer schema, orphan executions) and would <b>never delete or overwrite</b> the damaged data.</p>
      <button class="btn primary block" data-action="recovery-retry">Try again</button>
      <button class="btn block" data-action="recovery-stub">Import from export file</button>
      <button class="btn block" data-action="recovery-stub">Export raw data</button>
      <button class="btn block" data-action="recovery-stub">Advanced recovery</button></div>`;
    const h = host.querySelector('#rt'); if (h) h.focus();
  }
  A['recovery-retry'] = () => { ui.recovery = false; renderRecovery(); };
  A['recovery-stub'] = () => P.showSnack('Not part of the UX prototype.', [], 2000);

  /* ---------------------------------------------------------------- field handlers (typing, pickers) */
  function onField(el) {
    const f = el.dataset.field, e = topEntry();
    switch (f) {
      case 'name': e.draft.name = el.value; e.touchedName = true; P.updateTaskSheetLive(); break;
      case 'aliases': e.draft.aliases = el.value; break;
      case 'duePick': e.draft.duePick = el.value; e.touchedDue = true; P.updateTaskSheetLive(); break;
      case 'firstPick': e.draft.firstPick = el.value; e.touchedFirst = true; P.updateTaskSheetLive(); break;
      case 'count': e.draft.count = el.value.replace(/[^0-9]/g, ''); if (el.value !== e.draft.count) el.value = e.draft.count; P.updateTaskSheetLive(); break;
      case 'cTask': e.form.taskId = el.value; break;
      case 'cDate': e.form.date = el.value; P.updateCompletionLive(); break;
      case 'cTime': e.form.time = el.value; break;
      case 'cNote': e.form.note = el.value; break;
      case 'noteText': e.text = el.value; break;
      case 'snoozeDate': e.pickVal = el.value; break;
      case 'searchQ': ui.searchQ = el.value; P.renderSearchResults(); break;
      case 'histTask': ui.histTask = el.value; ui.histLimit = 60; P.renderScreen(); break;
      case 'simDate': if (LO.isDate(el.value)) setOffset(LO.diffDays(el.value, P.realToday()), false); break;
      case 'importFile': if (el.files && el.files[0]) importDryRun(el.files[0]); break;
      default: break;
    }
  }
  // `input` handles typing and pickers. `change` only handles <select> and file inputs: a text field also fires
  // `change` on blur (i.e. on pointer-down of the next tap), and re-rendering then would swallow that tap.
  document.addEventListener('input', (ev) => { if (ev.target.dataset && ev.target.dataset.field) { if (ev.target.type === 'file' || ev.target.tagName === 'SELECT') return; onField(ev.target); } });
  document.addEventListener('change', (ev) => { const t = ev.target; if (t.dataset && t.dataset.field && (t.tagName === 'SELECT' || t.type === 'file')) onField(t); });

  /* ---------------------------------------------------------------- delegated clicks */
  document.addEventListener('click', (ev) => {
    if (dev.tapCount && ev.target.closest('button, a, input, select, textarea, label, [data-action]')) { dev.taps += 1; P.renderTapChip(); }
    const el = ev.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const action = el.dataset.action;
    const fn = A[action];
    if (!fn) return;
    if (action !== 'snack' && !action.startsWith('banner')) P.logEvent((action + (el.dataset.id ? ':' + el.dataset.id : '')).slice(0, 40), 'tap', action === 'complete' || action === 'open' ? el.dataset.path : null);
    fn(el, ev);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && ui.stack.length) { ev.preventDefault(); P.pop(); return; }
    if (ev.key === 'Enter' && ev.target.id === 'f-name') { const b = document.getElementById('saveBtn'); if (b && !b.disabled) { ev.preventDefault(); b.click(); } }
  });

  /* ---------------------------------------------------------------- start-up + day rollover */
  function refreshOnReturn() {
    ui.sticky = {}; // completed rows re-sort on re-entry (X-2)
    if (!P.refreshDay(true)) P.renderAll();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshOnReturn(); });
  window.addEventListener('focus', () => P.refreshDay(true));
  setInterval(() => P.refreshDay(true), 20000);

  (function init() {
    const restored = P.loadPersisted();
    // Test / demo hooks: ?scenario=empty|many-overdue|...  &sim=3  &theme=dark  (documented in the README)
    let q = null;
    try { q = new URLSearchParams(location.search); } catch (e) { /* ignore */ }
    if (q && q.get('sim') && !restored) dev.offset = parseInt(q.get('sim'), 10) || 0;
    if (q && q.get('theme')) document.documentElement.setAttribute('data-theme', q.get('theme'));
    ui.T = P.getT();
    if (!restored) P.state = window.LOData.build((q && q.get('scenario')) || 'demo', ui.T);
    try { history.replaceState({ lo: 0 }, ''); } catch (e) { /* ignore */ }
    P.renderAll();
  })();
})();
