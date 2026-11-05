/* LifeOps M0 prototype — views (HTML string renderers). Throwaway prototype code. */
(function () {
  'use strict';
  const P = window.P, LO = P.LO, esc = P.esc, ic = P.ic, ui = P.ui, dev = P.dev, $ = P.$;
  const T = () => ui.T;
  const S = () => P.state;
  P.views = {};

  /* =============================================================== rows */
  /** o: {path, section, aliasMatch} */
  P.rowHTML = function (st, o) {
    o = o || {};
    const t = st.task, d = LO.describe(st, T());
    const asNeeded = st.kind === 'as_needed';
    const archived = !!t.archived_at;
    const done = st.satisfied && !asNeeded;
    const locked = done || archived;
    const stateLabel = d.label ? `, ${d.label}` : '';
    const aria = archived ? `${t.name}, archived` : done ? `${t.name}${stateLabel}, already done` : `Complete ${t.name}${stateLabel}`;
    const bodyComplete = dev.v.x1 === 'B' && !locked;
    const mainAction = bodyComplete ? 'complete' : 'open';
    const ring = done ? ic('check') : asNeeded && !archived ? ic('plus') : '';
    const meta = o.aliasMatch ? `matches “${o.aliasMatch}”` : d.meta;
    const cls = ['row', st.section === 'overdue' ? 'overdue' : '', done ? 'is-done' : '', o.section === 'done' ? 'keep' : '', ui.highlight === t.id ? 'flash' : ''].join(' ');
    return `<li class="${cls}" data-task-row="${t.id}">
      <button class="ctl" data-action="complete" data-id="${t.id}" data-path="${o.path || 'catalog'}" data-fid="c:${t.id}" aria-label="${esc(aria)}"${locked ? ' aria-disabled="true"' : ''}><span class="ring${asNeeded && !done ? ' plus' : ''}">${ring}</span></button>
      <button class="rmain" data-action="${mainAction}" data-id="${t.id}" data-path="${o.path || 'catalog'}" data-fid="r:${t.id}"${bodyComplete ? ` aria-label="${esc(aria)}"` : ''}>
        <span class="title">${t.is_favorite ? `<span class="star" title="Favorite">${ic('star', 'fill sm')}</span>` : ''}${esc(t.name)}</span>
        <span class="meta"><span class="status ${d.tone}">${esc(d.label)}</span>${meta ? `<span>${esc(meta)}</span>` : ''}</span>
      </button>
      <button class="more" data-action="menu" data-id="${t.id}" data-fid="m:${t.id}" aria-label="More actions for ${esc(t.name)}">${ic('more')}</button>
    </li>`;
  };

  function section(key, title, rows, o) {
    o = o || {};
    if (!rows.length) return '';
    const collapsed = o.collapsible && ui.collapsed[key];
    const exp = ui.expanded[key];
    const shown = o.limit && !exp ? rows.slice(0, o.limit) : rows;
    const count = o.count != null ? o.count : rows.length;
    const toggle = o.collapsible
      ? `<button class="toggle" data-action="collapse" data-key="${key}" aria-expanded="${!collapsed}" aria-label="${collapsed ? 'Expand' : 'Collapse'} ${esc(title)}">${ic(collapsed ? 'right' : 'down', 'sm')}</button>` : '<span class="grow"></span>';
    let h = `<section class="section" aria-label="${esc(title)}"><div class="sec-head ${key}"><h2>${esc(title)}</h2><span class="count">${count}</span><span class="hint">${esc(o.hint || '')}</span>${toggle}</div>`;
    if (!collapsed) {
      h += '<ul class="list">' + shown.map((s) => P.rowHTML(s, { path: o.pathFn ? o.pathFn(s) : 'today', section: key })).join('');
      if (o.limit && rows.length > o.limit) {
        h += `<li><button class="showall" data-action="expand" data-key="${key}">${exp ? 'Show less' : `Show all (${rows.length})`}</button></li>`;
      }
      h += '</ul>';
    }
    return h + '</section>';
  }

  /** X-2 variant A: completed rows keep their slot until the screen is re-entered. */
  function applySticky(b) {
    const keys = ['overdue', 'today', 'done', 'anytime', 'upcoming', 'quick'];
    for (const id of Object.keys(ui.sticky)) {
      const s = b.all.find((x) => x.id === id);
      if (!s) continue;
      for (const k of keys) { const i = b[k].indexOf(s); if (i >= 0) b[k].splice(i, 1); }
      const sp = ui.sticky[id];
      if (b[sp.section]) b[sp.section].splice(Math.min(sp.index, b[sp.section].length), 0, s);
    }
  }
  P.stickyFor = function (id) {
    if (dev.v.x2 !== 'A') return;
    const b = LO.buildToday(S(), T(), 8);
    for (const k of ['overdue', 'today', 'anytime', 'upcoming', 'quick', 'done']) {
      const i = b[k].findIndex((s) => s.id === id);
      if (i >= 0) { ui.sticky[id] = { section: k, index: i }; return; }
    }
  };

  /* =============================================================== Today */
  P.views.today = function () {
    const H = S().settings.upcoming_horizon_days;
    const b = LO.buildToday(S(), T(), 8);
    const activeCount = S().tasks.filter((t) => !t.archived_at).length;
    const nothingDue = b.overdue.length + b.today.length === 0;
    const hadDone = b.done.length > 0;
    applySticky(b);
    let h = '';
    if (activeCount === 0) {
      return `<div class="card"><div class="emoji" aria-hidden="true">✅</div><h3>Add your first task</h3><p>Create a task in a few seconds, then complete it with one tap.</p>
        <button class="btn primary" data-action="new-task">${ic('plus')} Add a task</button><div style="height:8px"></div>
        <button class="btn ghost" data-action="load-scenario" data-id="demo">Load synthetic demo data</button></div>`;
    }
    if (ui.demoNote && S().tasks.some((t) => t.synthetic)) {
      h += `<div class="card note" role="note"><span aria-hidden="true">${ic('info', 'sm')}</span><p><b>Synthetic demo data.</b> Every task here is invented for this prototype. Nothing is saved to a server.</p><button data-action="dismiss-demo">OK</button></div>`;
    }
    if (nothingDue) {
      h += `<div class="card"><div class="emoji" aria-hidden="true">${hadDone ? '🎉' : '☀️'}</div><h3>${hadDone ? 'All done for today' : 'Nothing due today'}</h3><p>${hadDone ? 'Everything due has been completed.' : 'Use Quick, Anytime or Search below.'}</p></div>`;
    }
    const count = (rows) => rows.filter((s) => !s.satisfied).length;
    const sections = {
      overdue: section('overdue', 'Overdue', b.overdue, { limit: 5, count: count(b.overdue) || b.overdue.length }),
      today: section('today', 'Today', b.today, { count: count(b.today) || b.today.length }),
      quick: section('quick', 'Quick', b.quick, { hint: 'Favorites & recents', pathFn: (s) => (s.task.is_favorite ? 'favorites' : 'recents') }),
      anytime: section('anytime', 'Anytime', b.anytime, { limit: 5, hint: 'No due date' }),
      upcoming: section('upcoming', 'Upcoming', b.upcoming, { hint: H ? `next ${H} days` : '' }),
      done: section('done', 'Done today', b.done, { collapsible: true }),
    };
    const order = dev.v.x3 === 'B' ? ['overdue', 'today', 'anytime', 'quick', 'upcoming', 'done'] : ['overdue', 'today', 'quick', 'anytime', 'upcoming', 'done'];
    h += order.map((k) => sections[k]).join('');
    if (b.snoozed.length) h += `<button class="footlink" data-action="show-snoozed">Snoozed (${b.snoozed.length})</button>`;
    return h;
  };

  /* =============================================================== Tasks */
  function taskFilter(st, f) {
    const archived = !!st.task.archived_at;
    if (f === 'archived') return archived;
    if (archived) return false;
    if (f === 'snoozed') return st.hidden && !st.satisfied;
    if (f === 'done') return st.kind === 'one_off' && st.count > 0;
    return !st.hidden && !(st.kind === 'one_off' && st.count > 0); // open
  }
  P.views.tasks = function () {
    const sts = S().tasks.map((t) => LO.statusOf(S(), t, T()));
    const filters = [['open', 'Open'], ['done', 'Done'], ['snoozed', 'Snoozed'], ['archived', 'Archived']];
    const counts = {};
    filters.forEach(([k]) => { counts[k] = sts.filter((s) => taskFilter(s, k)).length; });
    let h = '<div class="chips scroll" role="group" aria-label="Filter tasks">' + filters.map(([k, l]) =>
      `<button class="chip" data-action="filter" data-key="${k}" aria-pressed="${ui.filter === k}">${l} <span class="n">${counts[k]}</span></button>`).join('') + '</div>';
    const rows = sts.filter((s) => taskFilter(s, ui.filter)).sort(LO.byFavName);
    if (!S().tasks.length) {
      h += `<div class="empty"><div class="emoji">📝</div><p>No tasks yet.</p><button class="btn primary" data-action="new-task">${ic('plus')} Add a task</button></div>`;
    } else if (!rows.length) {
      const msg = { open: 'No open tasks.', done: 'No finished one-off tasks yet.', snoozed: 'Nothing is snoozed.', archived: 'No archived tasks.' }[ui.filter];
      h += `<div class="empty"><div class="emoji">🗂️</div><p>${msg}</p></div>`;
    } else {
      h += '<ul class="list" style="margin-top:6px">' + rows.map((s) => P.rowHTML(s, { path: 'catalog' })).join('') + '</ul>';
    }
    return h;
  };

  /* =============================================================== History */
  function histTime(e) { return e.time || '—'; }
  P.views.history = function () {
    const execs = S().executions.filter((e) => (ui.histTask ? e.task_id === ui.histTask : true) && (ui.showDeleted || !e.deleted_at)).sort(LO.cmpExecDesc);
    const opts = ['<option value="">All tasks</option>'].concat(S().tasks.slice().sort((a, b) => a.name.localeCompare(b.name)).map((t) =>
      `<option value="${t.id}"${ui.histTask === t.id ? ' selected' : ''}>${esc(t.name.length > 48 ? t.name.slice(0, 46) + '…' : t.name)}${t.archived_at ? ' (archived)' : ''}</option>`)).join('');
    let h = `<div class="toolrow"><select class="input" data-field="histTask" aria-label="Filter by task">${opts}</select>
      <button class="chip" role="switch" aria-checked="${ui.showDeleted}" aria-pressed="${ui.showDeleted}" data-action="toggle-deleted">Show deleted</button></div>`;
    if (!execs.length) {
      return h + `<div class="empty"><div class="emoji">🕘</div><p>${ui.histTask ? 'No completions for this task.' : 'No completions recorded yet.'}</p></div>`;
    }
    const shown = execs.slice(0, ui.histLimit);
    let day = null;
    for (const e of shown) {
      if (e.completed_on !== day) {
        if (day !== null) h += '</ul>';
        day = e.completed_on;
        const n = execs.filter((x) => x.completed_on === day && !x.deleted_at).length;
        h += `<h2 class="seclabel">${esc(LO.relDay(day, T()) === LO.fmtShort(day) ? LO.fmtShort(day) : LO.relDay(day, T()) + ' · ' + LO.fmtShort(day))} · ${n}</h2><ul class="list">`;
      }
      const t = LO.taskById(S(), e.task_id);
      h += `<li class="hrow${e.deleted_at ? ' deleted' : ''}"><span class="when">${histTime(e)}</span>
        <button class="what" data-action="edit-exec" data-id="${e.id}"><span class="t" style="font-weight:600;display:block">${esc(t ? t.name : e.task_name_snapshot)}${t && t.archived_at ? ' <span class="tag">archived</span>' : ''}</span>${e.note ? `<span class="n" style="display:block">${esc(e.note)}</span>` : ''}</button>
        ${e.deleted_at ? `<button class="del restore" data-action="restore-exec" data-id="${e.id}">Restore</button>` : `<button class="del" data-action="delete-exec" data-id="${e.id}" aria-label="Delete this completion of ${esc(t ? t.name : '')}">${ic('trash')}</button>`}</li>`;
    }
    h += '</ul>';
    if (execs.length > shown.length) h += `<button class="footlink" data-action="more-history">Show more (${execs.length - shown.length})</button>`;
    return h;
  };

  /* =============================================================== chrome */
  P.renderTopbar = function () {
    const titles = { today: ['Today', LO.fmtLong(T())], tasks: ['Tasks', ''], history: ['History', ''] }[ui.tab];
    $('#topbar').innerHTML = `<div class="titles"><h1>${titles[0]}</h1>${titles[1] ? `<div class="sub">${esc(titles[1])}</div>` : ''}</div>
      <button class="iconbtn" data-action="app-menu" aria-label="Menu" data-fid="appmenu">${ic('more')}</button>`;
  };
  P.renderSimbar = function () {
    const el = $('#simbar');
    const sim = dev.offset !== 0;
    el.hidden = !sim;
    if (sim) el.innerHTML = `<span>SIMULATED DATE · ${esc(LO.fmtLong(T()))} (${dev.offset > 0 ? '+' : ''}${dev.offset} d)</span><button data-action="sim-reset">Back to real</button>`;
  };
  P.renderTabs = function () {
    const tabs = [['today', 'Today', 'today'], ['tasks', 'Tasks', 'tasks'], ['history', 'History', 'history']];
    $('#tabs').innerHTML = tabs.map(([k, l, i]) => `<button data-action="tab" data-tab="${k}"${ui.tab === k ? ' aria-current="page"' : ''}><span class="pillbg">${ic(i)}</span>${l}</button>`).join('');
  };
  P.renderDock = function () {
    const dock = $('#dock');
    const covered = ui.stack.some((e) => e.t !== 'sheet');
    if (covered) { dock.innerHTML = ''; return; }
    if (ui.tab === 'history') dock.innerHTML = `<span style="flex:1"></span><button class="fab" data-action="add-completion" aria-label="Add completion">${ic('plus')}</button>`;
    else dock.innerHTML = `<button class="searchpill" data-action="search" data-fid="searchpill">${ic('search')}<span>Search tasks</span></button><button class="fab" data-action="new-task" aria-label="New task" data-fid="fab">${ic('plus')}</button>`;
  };
  P.renderScreen = function () {
    const el = $('#screen');
    const top = el.scrollTop;
    el.innerHTML = P.views[ui.tab]();
    el.scrollTop = top;
  };
  P.renderTapChip = function () { $('#tapchip').textContent = dev.tapCount ? `Taps: ${dev.taps}` : ''; };

  /* =============================================================== layers */
  P.detailLayer = function (entry) {
    const t = LO.taskById(S(), entry.id);
    if (!t) return '';
    const st = LO.statusOf(S(), t, T());
    const d = LO.describe(st, T());
    const L = LO.liveFor(S(), t.id).sort(LO.cmpExecDesc);
    const archived = !!t.archived_at;
    const asNeeded = st.kind === 'as_needed';
    let statusBlock = `<div class="big status ${d.tone}">${esc(d.label)}</div>`;
    const lines = [];
    if (st.kind === 'interval' && st.due) lines.push(`Next due ${LO.fmtLong(st.due)}${st.last ? ` — ${LO.plural(t.interval_count, t.interval_unit)} after the last completion (${LO.fmtShort(st.last)})` : ' (first due date)'}`);
    if (st.kind === 'one_off' && t.due_on) lines.push(`Due ${LO.fmtLong(t.due_on)}`);
    if (st.kind === 'daily') lines.push(`${st.progress} of ${st.target} done today`);
    if (st.kind === 'as_needed') lines.push(st.last ? `Last done ${LO.ago(st.last, T())} · ${LO.plural(st.countToday, 'time')} today` : 'Never done yet');
    if (st.kind === 'one_off' && st.count > 0 && !st.countToday) lines.push(`Completed ${LO.fmtShort(st.last)}`);
    if (st.hidden) lines.push(`Snoozed until ${LO.fmtLong(t.snoozed_until)}. Snooze only hides it; the due date is unchanged.`);
    statusBlock += lines.map((l) => `<div class="line">${esc(l)}</div>`).join('');
    if (st.hidden) statusBlock += `<div class="inline"><button class="btn" data-action="unsnooze" data-id="${t.id}">Unsnooze</button></div>`;
    const canSnooze = !archived && !asNeeded && !(st.kind === 'one_off' && st.count > 0) && !st.satisfied;
    const canAdd = LO.canAddCompletion(st);
    const actions = [
      canSnooze ? `<button class="btn" data-action="snooze" data-id="${t.id}">${ic('moon', 'sm')} ${st.kind === 'daily' ? 'Skip / snooze' : 'Snooze'}</button>` : '',
      canAdd ? `<button class="btn" data-action="add-completion" data-id="${t.id}">${ic('history', 'sm')} Add completion</button>` : '',
      `<button class="btn" data-action="edit-task" data-id="${t.id}">${ic('edit', 'sm')} Edit</button>`,
      archived ? `<button class="btn" data-action="restore-task" data-id="${t.id}">${ic('archive', 'sm')} Restore</button>` : `<button class="btn" data-action="archive" data-id="${t.id}">${ic('archive', 'sm')} Archive</button>`,
    ].join('');
    const rows = L.slice(0, 5).map((e) => `<div class="hrow"><span class="when">${esc(LO.relDay(e.completed_on, T()) === 'Today' || LO.relDay(e.completed_on, T()) === 'Yesterday' ? LO.relDay(e.completed_on, T()) : LO.fmtShort(e.completed_on))}<br><span style="font-weight:500">${esc(e.time || '')}</span></span>
      <button class="what" data-action="edit-exec" data-id="${e.id}"><span class="t" style="font-weight:600;display:block">${e.note ? esc(e.note) : 'Completed'}</span></button>
      <button class="del" data-action="delete-exec" data-id="${e.id}" aria-label="Delete completion of ${esc(LO.fmtShort(e.completed_on))}">${ic('trash')}</button></div>`).join('');
    let foot;
    if (archived) foot = `<button class="btn primary" data-action="restore-task" data-id="${t.id}">Restore task</button>`;
    else if (st.satisfied && !asNeeded) {
      foot = `<button class="btn" disabled style="opacity:1;color:var(--ok);border-color:var(--ok)">${ic('check', 'sm')} ${st.kind === 'one_off' && !st.countToday ? 'Completed' : 'Done today'}</button>` +
        (st.kind !== 'one_off' ? `<button class="btn primary" data-action="complete-extra" data-id="${t.id}">Add another</button>` : '');
    } else foot = `<button class="btn primary" data-action="complete" data-id="${t.id}" data-path="${ui.lastPath}" data-fid="dcomplete">${ic('check')} Complete${asNeeded && st.countToday ? ` (×${st.countToday} today)` : ''}</button>`;
    return `<div class="layer" role="dialog" aria-label="Task details" aria-modal="true">
      <div class="lhead"><button class="iconbtn" data-action="back" aria-label="Back">${ic('back')}</button><h2 tabindex="-1" data-autofocus>Details</h2>
        <button class="iconbtn" data-action="toggle-fav" data-id="${t.id}" aria-pressed="${!!t.is_favorite}" aria-label="${t.is_favorite ? 'Remove from favorites' : 'Add to favorites'}" style="color:${t.is_favorite ? 'var(--warn)' : 'var(--muted)'}">${ic('star', t.is_favorite ? 'fill' : '')}</button></div>
      <div class="lbody">
        <div class="dhero"><h1>${esc(t.name)}</h1><div class="badges"><span class="tag">${esc(LO.scheduleText(t))}</span>${t.synthetic ? '<span class="tag demo">Synthetic demo</span>' : ''}${archived ? '<span class="tag">Archived</span>' : ''}${(t.aliases || []).length ? `<span class="alias">Aliases: ${esc(t.aliases.join(', '))}</span>` : ''}</div></div>
        <div class="dstatus">${statusBlock}</div>
        <div class="actions">${actions}</div>
        <h2 class="seclabel">Last completions</h2>
        ${rows ? `<div class="list">${rows}</div>` : '<p class="help" style="padding:0 4px">Never completed.</p>'}
        ${L.length ? `<button class="footlink" data-action="task-history" data-id="${t.id}" style="margin-top:8px">All history for this task (${L.length})</button>` : ''}
      </div>
      <div class="lfoot">${foot}</div></div>`;
  };

  P.searchLayer = function () {
    return `<div class="layer" role="dialog" aria-label="Search tasks" aria-modal="true">
      <div class="lhead"><button class="iconbtn" data-action="back" aria-label="Back">${ic('back')}</button>
        <div class="searchbar"><input id="searchInput" data-field="searchQ" data-autofocus type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Search tasks" aria-label="Search tasks" value="${esc(ui.searchQ)}">
        <button class="iconbtn" data-action="search-clear" aria-label="Clear search">${ic('close')}</button></div></div>
      <div class="lbody" id="searchBody"><div id="searchResults"></div></div></div>`;
  };
  P.renderSearchResults = function () {
    const el = $('#searchResults');
    if (!el) return;
    const r = LO.search(S(), ui.searchQ, T());
    const activeFid = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.fid : null;
    let h = '';
    if (r.mode === 'recents') {
      h += '<h2 class="seclabel">Recent</h2>';
      h += r.results.length ? '<ul class="list">' + r.results.map((x) => P.rowHTML(x.st, { path: 'search' })).join('') + '</ul>'
        : '<div class="empty"><div class="emoji">🔎</div><p>Nothing completed yet. Start typing to find a task.</p></div>';
    } else {
      h += r.results.length ? '<ul class="list">' + r.results.map((x) => P.rowHTML(x.st, { path: 'search', aliasMatch: x.alias })).join('') + '</ul>'
        : `<div class="empty"><div class="emoji">🤷</div><p>No tasks match “${esc(ui.searchQ.trim())}”.</p></div>`;
      if (r.canCreate) h += `<ul class="list" style="margin-top:10px"><li><button class="createrow" data-action="create-from-search">${ic('plus')}<span>Create “${esc(ui.searchQ.trim())}”</span></button></li></ul>`;
    }
    el.innerHTML = h;
    if (activeFid) focusFid(activeFid);
  };

  P.settingsLayer = function () {
    const H = S().settings.upcoming_horizon_days;
    const rep = ui.importReport;
    return `<div class="layer" role="dialog" aria-label="Settings" aria-modal="true">
      <div class="lhead"><button class="iconbtn" data-action="back" aria-label="Back">${ic('back')}</button><h2 tabindex="-1" data-autofocus>Settings</h2></div>
      <div class="lbody">
        <div class="devbox"><h3>Upcoming horizon</h3><p>How many days ahead Upcoming looks (0 hides it). Default 7.</p>
          <div class="stepper" role="group" aria-label="Upcoming horizon in days"><button data-action="horizon" data-delta="-1" aria-label="Fewer days">−</button><span class="val" aria-live="polite">${H}</span><button data-action="horizon" data-delta="1" aria-label="More days">+</button></div></div>
        <div class="devbox"><h3>Data <span class="tag">stub</span></h3><p>The prototype keeps data in memory only; reloading resets it (unless you enable browser storage in Developer tools). Export and import are illustrative: import is a dry run and never changes anything. Durability, backup and restore are validated by the separate technology harness, not here.</p>
          <div class="kv"><span>Last exported</span><b>never</b></div>
          <button class="btn block" data-action="export-json">Export JSON (download)</button><div style="height:8px"></div>
          <label class="btn block" style="cursor:pointer">Import file — dry run only<input type="file" accept="application/json,.json" data-field="importFile" style="display:none"></label>
          ${rep ? `<div class="code" style="margin-top:10px">${esc(rep)}</div>` : ''}</div>
        <div class="devbox"><h3>About this prototype</h3><p>LifeOps M0 mobile UX prototype. Throwaway code that follows the proposed specs in <code>docs/M0_PRODUCT_VALIDATION.md</code> and <code>docs/M1_FUNCTIONAL_SPEC.md</code> (Draft PR #1). It does not decide the technology stack. All tasks are synthetic.</p></div>
        <button class="btn block" style="margin-top:12px" data-action="open-dev">${ic('wrench', 'sm')} Developer tools</button>
      </div></div>`;
  };

  P.devLayer = function () {
    const v = dev.v;
    const chip = (name, key, val, label) => `<button class="chip" data-action="variant" data-key="${key}" data-val="${val}" aria-pressed="${String(v[key]) === String(val)}">${label}</button>`;
    const sw = (label, on, action) => `<button class="switch" role="switch" aria-checked="${on}" data-action="${action}"><span>${label}</span><span class="track"></span></button>`;
    const log = dev.log.slice(-40).reverse().map((e) => `${e.time} ${e.screen} · ${e.element} ${e.action}${e.launch_path ? ' [' + e.launch_path + ']' : ''}`).join('\n');
    return `<div class="layer" role="dialog" aria-label="Developer tools" aria-modal="true">
      <div class="lhead"><button class="iconbtn" data-action="back" aria-label="Back">${ic('back')}</button><h2 tabindex="-1" data-autofocus>Developer tools</h2><span class="tag demo" style="margin-right:10px">DEV ONLY</span></div>
      <div class="lbody">
        <div class="devbox"><h3>Date simulator</h3>
          <div class="kv"><span>Simulated today</span><b>${esc(LO.fmtLong(T()))}</b></div>
          <div class="kv"><span>Real device date</span><b>${esc(LO.fmtLong(P.realToday()))}</b></div>
          <div class="chips" style="margin-top:6px">
            <button class="chip" data-action="sim" data-days="-1">−1 day</button><button class="chip" data-action="sim" data-days="1">+1 day</button>
            <button class="chip" data-action="sim" data-days="3">+3 days</button><button class="chip" data-action="sim" data-days="5">+5 days</button><button class="chip" data-action="sim" data-days="7">+1 week</button><button class="chip" data-action="sim" data-days="30">+30 days</button></div>
          <div style="height:8px"></div>
          <button class="btn primary block" data-action="sim-midnight">Roll over to next day (midnight)</button>
          <label class="field"><span class="lbl">Jump to date</span><input class="input" type="date" value="${T()}" data-field="simDate"></label>
          <div style="height:8px"></div><button class="btn block" data-action="sim-reset">Back to real today</button>
          <p>Completions are dated with the simulated day; the clock time shown is the real time of the tap.</p></div>
        <div class="devbox"><h3>Scenario (replaces all data)</h3><p>Resets in-memory data to a synthetic scenario relative to the simulated today.</p>
          ${window.LOData.SCENARIOS.map((s) => `<button class="opt" data-action="load-scenario" data-id="${s.id}">${esc(s.label)}<small>${esc(s.hint)}</small></button>`).join('')}</div>
        <div class="devbox"><h3>Failure states</h3>
          ${sw('Saves fail (every change is rejected)', dev.failSaves, 'toggle-fail')}
          <button class="btn block" data-action="show-recovery">Show startup recovery screen</button></div>
        <div class="devbox"><h3>UX variants (M0 §5)</h3>
          <span class="lbl">X-1 Complete control</span><div class="chips">${chip('x1', 'x1', 'A', 'A · Leading control')}${chip('x1', 'x1', 'B', 'B · Row tap completes')}</div>
          <span class="lbl" style="margin-top:12px">X-2 Completed rows</span><div class="chips">${chip('x2', 'x2', 'A', 'A · Stay in place')}${chip('x2', 'x2', 'B', 'B · Move at once')}</div>
          <span class="lbl" style="margin-top:12px">X-3 Quick section</span><div class="chips">${chip('x3', 'x3', 'A', 'A · Under Today')}${chip('x3', 'x3', 'B', 'B · Below Anytime')}</div>
          <span class="lbl" style="margin-top:12px">X-4 Undo window</span><div class="chips">${chip('x4', 'x4', 5, '5 s')}${chip('x4', 'x4', 8, '8 s')}${chip('x4', 'x4', 15, '15 s')}</div></div>
        <div class="devbox"><h3>Instrumentation</h3>
          ${sw('Show tap counter', dev.tapCount, 'toggle-taps')}
          <div class="kv"><span>Taps counted</span><b>${dev.taps}</b></div>
          <div class="chips"><button class="chip" data-action="reset-taps">Reset counter</button><button class="chip" data-action="copy-log">Copy event log (JSON)</button><button class="chip" data-action="clear-log">Clear log</button></div>
          <p>Newest first. launch_path = today · favorites · recents · search · catalog.</p>
          <div class="code" tabindex="0" aria-label="Event log">${esc(log || '(empty)')}</div></div>
        <div class="devbox"><h3>Browser storage</h3>
          ${sw('Keep data in this browser (localStorage)', dev.persist, 'toggle-persist')}
          <p>Off by default, so reloading resets the demo. Turn on to survive reloads during a trial. This is a convenience, not a durability test.</p></div>
      </div></div>`;
  };

  P.layerHTML = function (e) {
    if (e.t === 'detail') return P.detailLayer(e);
    if (e.t === 'search') return P.searchLayer();
    if (e.t === 'settings') return P.settingsLayer();
    if (e.t === 'dev') return P.devLayer();
    return '';
  };

  /* =============================================================== sheets */
  const sheetFrame = (title, body, foot) => `<div class="scrim" data-action="sheet-dismiss"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div>
    <div class="shead"><h2 tabindex="-1" data-autofocus>${esc(title)}</h2><button class="iconbtn" data-action="sheet-dismiss" aria-label="Close">${ic('close')}</button></div>
    <div class="sbody">${body}</div>${foot ? `<div class="sfoot">${foot}</div>` : ''}</div>`;

  function menuSheet(e) {
    const t = LO.taskById(S(), e.id);
    if (!t) return '';
    const st = LO.statusOf(S(), t, T());
    const archived = !!t.archived_at;
    const items = [];
    items.push(['open', ic('info'), 'Details', '']);
    if (!archived && st.kind !== 'as_needed' && !st.satisfied) {
      if (st.hidden) items.push(['unsnooze', ic('moon'), 'Unsnooze', `Snoozed until ${LO.fmtShort(t.snoozed_until)}`]);
      else items.push(['snooze', ic('moon'), st.kind === 'daily' ? 'Skip today / snooze…' : 'Snooze…', 'Hide it for a while; the due date stays']);
    }
    if (LO.canAddCompletion(st)) items.push(['add-completion', ic('history'), 'Add completion…', 'For another day, e.g. yesterday']);
    items.push(['edit-task', ic('edit'), 'Edit…', '']);
    items.push(['toggle-fav', ic('star', t.is_favorite ? 'fill' : ''), t.is_favorite ? 'Remove from favorites' : 'Add to favorites', '']);
    items.push([archived ? 'restore-task' : 'archive', ic('archive'), archived ? 'Restore' : 'Archive', archived ? '' : 'Removes it from Today, Quick and Search']);
    return sheetFrame(t.name, '<ul class="menu" style="margin:0 -18px">' + items.map(([a, i, l, s]) =>
      `<li><button data-action="${a}" data-id="${t.id}" data-from="menu">${i}<span>${esc(l)}${s ? `<span class="sub">${esc(s)}</span>` : ''}</span></button></li>`).join('') + '</ul>');
  }

  function snoozeSheet(e) {
    const t = LO.taskById(S(), e.id);
    const st = LO.statusOf(S(), t, T());
    const opts = [];
    if (t.kind === 'daily') opts.push(['Skip today', LO.addDays(T(), 1)]);
    opts.push(['Tomorrow', LO.addDays(T(), 1)], ['In 3 days', LO.addDays(T(), 3)], ['Next week', LO.addDays(T(), 7)]);
    const body = `<p class="help" style="margin-top:0"><b>Snooze hides this task</b> until the chosen day. ${st.due ? `Its due date (${LO.fmtShort(st.due)}) does not change` : 'Nothing is recorded as done'}; to change the due date, use Edit.</p>` +
      opts.map(([l, d]) => `<button class="opt" data-action="snooze-set" data-date="${d}" data-id="${t.id}">${l}<small>${LO.fmtShort(d)}</small></button>`).join('') +
      `<button class="opt" data-action="snooze-pick" aria-expanded="${!!e.picking}">Pick date…<small>${e.picking ? '' : ''}</small></button>` +
      (e.picking ? `<label class="field" style="margin-top:12px"><span class="lbl">Snooze until</span><input class="input" type="date" id="snoozeDate" data-field="snoozeDate" min="${LO.addDays(T(), 1)}" value="${esc(e.pickVal || '')}" data-autofocus></label><div class="err" id="snoozeErr" role="alert">${esc(e.err || '')}</div>
        <div style="height:10px"></div><button class="btn primary block" data-action="snooze-pick-save" data-id="${t.id}">Snooze</button>` : '');
    return sheetFrame(`Snooze “${t.name.length > 28 ? t.name.slice(0, 27) + '…' : t.name}”`, body);
  }

  /* ----- create / edit task ----- */
  function taskSheet(e) {
    const d = e.draft, editing = e.mode === 'edit';
    const seg = (key, val, label) => `<button role="radio" aria-checked="${d[key] === val}" data-action="draft-set" data-key="${key}" data-val="${val}" data-fid="seg:${key}:${val}">${label}</button>`;
    const chip = (key, val, label) => `<button class="chip" data-action="draft-set" data-key="${key}" data-val="${val}" aria-pressed="${d[key] === val}" data-fid="chip:${key}:${val}">${label}</button>`;
    let when = '';
    if (d.kind === 'one_off') {
      when = `<div class="field"><span class="lbl" id="duelbl">Due</span><div class="chips" role="group" aria-labelledby="duelbl">${chip('due', 'none', 'No date')}${chip('due', 'today', 'Today')}${chip('due', 'tomorrow', 'Tomorrow')}${chip('due', 'pick', 'Pick…')}</div>
        ${d.due === 'pick' ? `<input class="input" style="margin-top:10px" type="date" data-field="duePick" value="${esc(d.duePick)}" aria-label="Due date"><div class="err" id="duePickErr"></div>` : ''}</div>`;
    } else if (d.kind === 'daily') {
      when = `<div class="field"><span class="lbl" id="tgtlbl">Times per day</span><div class="stepper" role="group" aria-labelledby="tgtlbl"><button data-action="step" data-key="dailyTarget" data-delta="-1" aria-label="Fewer">−</button><span class="val" id="targetVal">${esc(d.dailyTarget)}</span><button data-action="step" data-key="dailyTarget" data-delta="1" aria-label="More">+</button></div>
        <div class="help">Daily tasks never become overdue; a missed day leaves no debt.</div></div>`;
    } else if (d.kind === 'interval') {
      const showFirst = !(editing && LO.liveFor(S(), e.id).length);
      when = `<div class="field"><span class="lbl" id="evlbl">Repeat every</span><div style="display:flex;gap:8px;align-items:center"><input class="input" style="width:88px;text-align:center" inputmode="numeric" pattern="[0-9]*" data-field="count" value="${esc(d.count)}" aria-labelledby="evlbl">
        <div class="seg" role="radiogroup" aria-label="Unit" style="flex:1">${seg('unit', 'day', 'days')}${seg('unit', 'week', 'weeks')}${seg('unit', 'month', 'months')}</div></div><div class="err" id="countErr"></div>
        <div class="help">Counted from the last time it was actually done (early or late).</div></div>
        ${showFirst ? `<div class="field"><span class="lbl" id="firstlbl">First due</span><div class="chips" role="group" aria-labelledby="firstlbl">${chip('first', 'today', 'Today')}${chip('first', 'tomorrow', 'Tomorrow')}${chip('first', 'pick', 'Pick…')}</div>
          ${d.first === 'pick' ? `<input class="input" style="margin-top:10px" type="date" data-field="firstPick" value="${esc(d.firstPick)}" aria-label="First due date"><div class="err" id="firstPickErr"></div>` : ''}</div>` : ''}
        <div class="help" id="duePreview" aria-live="polite"></div>`;
    } else {
      when = '<div class="help" style="margin-top:12px">As-needed tasks have no schedule. They are quick to launch from Favorites, Recents and Search, and every tap logs a completion.</div>';
    }
    const body = `${!editing && e.draftRestored ? '<div class="banner info" style="margin:8px 0 0"><span class="grow">Draft restored</span><button data-action="draft-clear">Clear</button></div>' : ''}
      <label class="field"><span class="lbl">Name</span><input class="input" id="f-name" data-field="name" data-autofocus maxlength="120" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" value="${esc(d.name)}" placeholder="e.g. Water the plants"></label>
      <div class="err" id="nameErr" role="alert"></div><div class="warnmsg" id="nameWarn" role="status"></div>
      <div class="field"><span class="lbl" id="whenlbl">When</span><div class="seg" role="radiogroup" aria-labelledby="whenlbl">${seg('kind', 'one_off', 'Once')}${seg('kind', 'daily', 'Daily')}${seg('kind', 'interval', 'Repeats')}${seg('kind', 'as_needed', 'As needed')}</div></div>
      ${when}
      <div class="field" style="margin-top:12px"><button class="switch" role="switch" aria-checked="${!!d.fav}" data-action="draft-fav" data-fid="draftfav"><span>${ic('star', 'sm')} Favorite <span class="help">(shows in Quick)</span></span><span class="track"></span></button></div>
      <details class="more-opts"${d.aliases ? ' open' : ''}><summary>More options</summary><label class="field" style="margin-top:4px"><span class="lbl">Search aliases (comma separated)</span><input class="input" data-field="aliases" value="${esc(d.aliases)}" placeholder="e.g. sheets, bedding" autocapitalize="none"></label></details>
      <div class="err" id="saveErr" role="alert">${esc(e.err || '')}</div>`;
    return sheetFrame(editing ? 'Edit task' : 'New task', body,
      `<button class="btn" data-action="sheet-dismiss">${editing ? 'Cancel' : 'Close'}</button><button class="btn primary" id="saveBtn" data-action="save-task">${editing ? 'Save' : 'Save task'}</button>`);
  }
  P.updateTaskSheetLive = function () {
    const e = ui.stack[ui.stack.length - 1];
    if (!e || e.type !== 'task') return;
    const v = LO.validateDraft(S(), e.draft, e.mode === 'edit' ? e.id : null, T());
    const set = (id, txt) => { const n = document.getElementById(id); if (n) n.textContent = txt || ''; };
    set('nameWarn', v.dup && !v.errors.name ? 'A task with this name already exists — you can still save.' : '');
    set('countErr', v.errors.count); set('duePickErr', e.touchedDue ? v.errors.duePick : ''); set('firstPickErr', e.touchedFirst ? v.errors.firstPick : '');
    set('nameErr', e.touchedName ? v.errors.name : '');
    const btn = document.getElementById('saveBtn');
    if (btn) btn.disabled = !v.ok;
    const pv = document.getElementById('duePreview');
    if (pv) {
      const p = LO.previewDue(S(), e.draft, T(), e.mode === 'edit' ? e.id : null);
      pv.textContent = p ? `Next due: ${LO.fmtLong(p.due)}${p.last ? ' (from the last completion)' : ''}` : '';
    }
  };

  /* ----- add / edit completion ----- */
  function completionSheet(e) {
    const f = e.form, editing = e.mode === 'edit';
    const tasks = S().tasks.filter((t) => !t.archived_at && (t.id === f.taskId || !(t.kind === 'one_off' && LO.liveFor(S(), t.id).length))).sort((a, b) => a.name.localeCompare(b.name));
    const yesterday = LO.addDays(T(), -1);
    const taskField = e.pickTask || editing
      ? `<label class="field"><span class="lbl">Task</span><select class="input" data-field="cTask" data-autofocus>${tasks.map((t) => `<option value="${t.id}"${t.id === f.taskId ? ' selected' : ''}>${esc(t.name.length > 60 ? t.name.slice(0, 58) + '…' : t.name)}</option>`).join('')}</select></label>`
      : `<p style="margin:4px 0 0;font-weight:700">${esc((LO.taskById(S(), f.taskId) || {}).name)}</p>`;
    const body = `${taskField}
      <div class="field"><span class="lbl" id="cdlbl">Date</span><div class="chips" role="group" aria-labelledby="cdlbl"><button class="chip" data-action="c-date" data-date="${T()}" aria-pressed="${f.date === T()}">Today</button><button class="chip" data-action="c-date" data-date="${yesterday}" aria-pressed="${f.date === yesterday}">Yesterday</button></div>
        <input class="input" style="margin-top:10px" type="date" id="cDate" data-field="cDate" max="${T()}" value="${esc(f.date)}" aria-label="Date"><div class="err" id="cErr" role="alert"></div></div>
      <label class="field"><span class="lbl">Time (optional)</span><input class="input" type="time" data-field="cTime" value="${esc(f.time || '')}"></label>
      <label class="field"><span class="lbl">Note (optional)</span><textarea class="input" data-field="cNote" maxlength="1000" placeholder="Anything worth remembering">${esc(f.note || '')}</textarea></label>
      <div class="err" id="saveErr" role="alert">${esc(e.err || '')}</div>`;
    return sheetFrame(editing ? 'Edit completion' : 'Add completion', body,
      (editing ? `<button class="btn danger" data-action="delete-exec-sheet" data-id="${e.execId}">Delete</button>` : '<button class="btn" data-action="sheet-dismiss">Cancel</button>') +
      '<button class="btn primary" id="saveBtn" data-action="save-completion">Save</button>');
  }
  P.updateCompletionLive = function () {
    const e = ui.stack[ui.stack.length - 1];
    if (!e || e.type !== 'completion') return;
    const f = e.form;
    let err = '';
    if (!LO.isDate(f.date)) err = 'Choose a date';
    else if (f.date > T()) err = `Can’t be in the future (today is ${LO.fmtShort(T())})`;
    const n = document.getElementById('cErr'); if (n) n.textContent = err;
    const b = document.getElementById('saveBtn'); if (b) b.disabled = !!err;
  };

  function noteSheet(e) {
    const ex = S().executions.find((x) => x.id === e.execId);
    return sheetFrame('Add a note', `<label class="field"><span class="lbl">Note</span><textarea class="input" id="noteText" data-field="noteText" data-autofocus maxlength="1000" placeholder="Optional">${esc(ex && ex.note ? ex.note : '')}</textarea></label>`,
      '<button class="btn" data-action="sheet-dismiss">Cancel</button><button class="btn primary" data-action="save-note">Save note</button>');
  }

  function appMenuSheet() {
    return sheetFrame('Menu', `<ul class="menu" style="margin:0 -18px"><li><button data-action="open-settings">${ic('gear')}<span>Settings</span></button></li>
      <li><button data-action="open-dev">${ic('wrench')}<span>Developer tools<span class="sub">Date simulator, scenarios, failure states</span></span></button></li></ul>`);
  }

  P.sheetHTML = function (e) {
    switch (e.type) {
      case 'menu': return menuSheet(e);
      case 'snooze': return snoozeSheet(e);
      case 'task': return taskSheet(e);
      case 'completion': return completionSheet(e);
      case 'note': return noteSheet(e);
      case 'appmenu': return appMenuSheet();
      default: return '';
    }
  };

  /* =============================================================== overlays + render all */
  function focusFid(fid) {
    if (!fid) return;
    const n = document.querySelector(`[data-fid="${CSS.escape(fid)}"]`);
    if (n) n.focus({ preventScroll: true });
  }
  P.focusFid = focusFid;
  P.renderLayer = function (force) {
    const host = $('#layers');
    const entry = [...ui.stack].reverse().find((e) => e.t !== 'sheet') || null;
    $('#shell').classList.toggle('has-layer', !!entry);
    if (!entry) { host.innerHTML = ''; P._layerEntry = null; return; }
    const same = entry === P._layerEntry;
    if (same && !force) return;
    if (entry.t === 'search' && same && document.getElementById('searchResults')) { P.renderSearchResults(); return; }
    const old = host.querySelector('.lbody');
    const prevTop = old ? old.scrollTop : 0;
    const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fid : null;
    host.innerHTML = P.layerHTML(entry);
    P._layerEntry = entry;
    if (entry.t === 'search') P.renderSearchResults();
    if (same) { const nb = host.querySelector('.lbody'); if (nb) nb.scrollTop = prevTop; focusFid(active); }
    else {
      const af = host.querySelector('[data-autofocus]');
      if (af) af.focus({ preventScroll: true });
    }
  };
  P.renderSheet = function (force) {
    const host = $('#sheetHost');
    const top = ui.stack[ui.stack.length - 1];
    if (!top || top.t !== 'sheet') {
      if (host.firstChild) {
        host.innerHTML = ''; P._sheetEntry = null;
        if (ui.returnFocus) { focusFid(ui.returnFocus); ui.returnFocus = null; }
      }
      return;
    }
    const isNew = top !== P._sheetEntry;
    if (!isNew && !force) return;
    const sb = host.querySelector('.sbody');
    const keepTop = !isNew && sb ? sb.scrollTop : 0;
    host.innerHTML = P.sheetHTML(top);
    if (!isNew) { const nb = host.querySelector('.sbody'); if (nb) nb.scrollTop = keepTop; }
    P._sheetEntry = top;
    if (top.type === 'task') P.updateTaskSheetLive();
    if (top.type === 'completion') P.updateCompletionLive();
    if (isNew) {
      const af = host.querySelector('[data-autofocus]');
      if (af) af.focus({ preventScroll: true });
    }
  };
  P.renderOverlays = function () {
    P.renderLayer(false);
    P.renderSheet();
    const covered = ui.stack.length > 0;
    for (const sel of ['#topbar', '#screen', '#dock', '#tabs']) {
      const n = $(sel);
      if (covered) { n.setAttribute('inert', ''); n.setAttribute('aria-hidden', 'true'); } else { n.removeAttribute('inert'); n.removeAttribute('aria-hidden'); }
    }
    const layerOpen = ui.stack.some((e) => e.t !== 'sheet');
    const lay = $('#layers');
    if (layerOpen && ui.stack[ui.stack.length - 1].t === 'sheet') lay.setAttribute('inert', ''); else lay.removeAttribute('inert');
    P.renderDock();
  };
  P.renderAll = function () {
    const active = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fid : null;
    P.renderSimbar(); P.renderTopbar(); P.renderBanner(); P.renderScreen(); P.renderTabs();
    P.renderLayer(true); P.renderOverlays(); P.renderTapChip();
    if (active && !ui.stack.length) focusFid(active);
  };
})();
