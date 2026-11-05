/*
 * LifeOps M0 prototype — core: shared state, commit/undo, snackbar, navigation stack.
 * Throwaway prototype code. All state is in memory (optional localStorage convenience in Developer tools).
 */
(function () {
  'use strict';
  const P = (window.P = {});
  const LO = window.LO;
  P.LO = LO;

  /* ---------- helpers ---------- */
  P.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    more: '<circle cx="12" cy="5" r="1.8" class="f"/><circle cx="12" cy="12" r="1.8" class="f"/><circle cx="12" cy="19" r="1.8" class="f"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    today: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5M12 8v4.5l3 2"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10h14V9M10 13h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01" stroke-width="3"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -6)"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0 4.9 4.9L21 13l-3 3-1.6-1.6-8 8L6 21l-3-3 8-8L9.5 8.5z" transform="scale(.9) translate(1 0)"/>',
    note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8 9h8M8 13h4"/>',
  };
  P.ic = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${(ICONS[name] || '').replace(/class="f"/g, 'fill="currentColor" stroke="none"')}</svg>`;
  P.$ = (s) => document.querySelector(s);

  /* ---------- UI + developer state ---------- */
  P.dev = {
    offset: 0, // simulated days from the device's real date
    failSaves: false,
    v: { x1: 'A', x2: 'A', x3: 'A', x4: 8 }, // variants from M0 §5 (defaults per M1 spec §D)
    tapCount: false, taps: 0, log: [],
    persist: false,
  };
  P.ui = {
    tab: 'today', stack: [], skipPop: 0, filter: 'open', histTask: '', showDeleted: false, histLimit: 60,
    collapsed: { done: false }, expanded: {}, sticky: {}, highlight: null, snack: null, banner: null,
    draft: null, demoNote: true, T: null, lastRealDate: null, recovery: false, returnFocus: null, lastPath: 'catalog',
    searchQ: '', scenario: 'demo',
  };
  const ui = P.ui, dev = P.dev;

  P.realToday = () => LO.localToday();
  P.getT = () => LO.addDays(P.realToday(), dev.offset);

  /* ---------- storage convenience (off by default; prototype state is in memory) ---------- */
  const KEY = 'lifeops-m0-prototype-v1';
  P.persistNow = function () {
    if (!dev.persist) return;
    try { localStorage.setItem(KEY, JSON.stringify({ state: P.state, offset: dev.offset, v: dev.v, scenario: ui.scenario })); } catch (e) { /* storage unavailable: ignore */ }
  };
  P.loadPersisted = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const o = JSON.parse(raw);
      if (!o || !o.state || !Array.isArray(o.state.tasks)) return false;
      P.state = o.state; dev.offset = o.offset || 0; dev.v = Object.assign(dev.v, o.v || {}); dev.persist = true; ui.scenario = o.scenario || 'demo';
      return true;
    } catch (e) { return false; }
  };
  P.clearPersisted = function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };

  /* ---------- snapshots, commit, undo ---------- */
  P.snapshot = () => JSON.parse(JSON.stringify({ tasks: P.state.tasks, executions: P.state.executions }));
  P.restoreSnapshot = function (snap) {
    P.state.tasks = JSON.parse(JSON.stringify(snap.tasks));
    P.state.executions = JSON.parse(JSON.stringify(snap.executions));
  };
  /**
   * One user action = one all-or-nothing change. `fn` mutates P.state.
   * With "Saves fail" on (developer tools) nothing is applied and the UI shows an error (spec §D: nothing lost silently).
   * Returns {ok, value, snap} — callers decide how to present a failure (opts.inline keeps a sheet open).
   */
  P.commit = function (fn, opts) {
    opts = opts || {};
    if (dev.failSaves) {
      const msg = 'Couldn’t save. Nothing was changed.';
      if (!opts.inline) P.setBanner({ kind: 'bad', msg, retry: opts.retry || null });
      return { ok: false, error: msg };
    }
    const snap = P.snapshot();
    try {
      const value = fn(P.state);
      ui.banner = null;
      P.persistNow();
      return { ok: true, value, snap };
    } catch (e) {
      P.restoreSnapshot(snap);
      const msg = 'Couldn’t save: ' + (e && e.message ? e.message : 'unknown error');
      if (!opts.inline) P.setBanner({ kind: 'bad', msg, retry: null });
      return { ok: false, error: msg };
    }
  };

  /* ---------- event log + launch path (throwaway instrumentation, M0 §5) ---------- */
  P.screenName = function () {
    const top = ui.stack[ui.stack.length - 1];
    if (top) return top.t === 'sheet' ? 'sheet:' + top.type : top.t;
    return ui.tab;
  };
  P.logEvent = function (element, action, path) {
    dev.log.push({ time: new Date().toISOString().slice(11, 23), screen: P.screenName(), element, action, launch_path: path || null });
    if (dev.log.length > 300) dev.log.shift();
  };

  /* ---------- banner ---------- */
  P.setBanner = function (b) { ui.banner = b; P.renderBanner(); };
  P.renderBanner = function () {
    const el = P.$('#banner');
    const b = ui.banner;
    if (!b) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="banner ${b.kind}">${b.kind === 'bad' ? P.ic('info', 'sm') : ''}<span class="grow">${P.esc(b.msg)}</span>` +
      (b.retry ? '<button data-action="banner-retry">Retry</button>' : '') + '<button data-action="banner-dismiss" aria-label="Dismiss">Dismiss</button></div>';
    if (b.kind === 'info') { clearTimeout(P._bt); P._bt = setTimeout(() => { if (ui.banner === b) { ui.banner = null; P.renderBanner(); } }, 5000); }
  };

  /* ---------- snackbar (single slot, replaced by the next action; Undo instead of confirmation) ---------- */
  let snackTimer = null;
  P.hideSnack = function () { clearTimeout(snackTimer); ui.snack = null; P.$('#snack').innerHTML = ''; };
  P.showSnack = function (msg, actions, ms) {
    clearTimeout(snackTimer);
    ui.snack = { msg, actions: actions || [] };
    const dur = ms || (actions && actions.length ? dev.v.x4 * 1000 : 3500);
    P.$('#snack').innerHTML = `<div class="snackbar"><div class="srow"><span class="msg">${P.esc(msg)}</span>` +
      ui.snack.actions.map((a, i) => `<button class="sact" data-action="snack" data-i="${i}">${P.esc(a.label)}</button>`).join('') +
      `</div><div class="bar" style="animation-duration:${dur}ms"></div></div>`;
    snackTimer = setTimeout(P.hideSnack, dur);
  };

  /* ---------- navigation stack (layers + sheets) wired to the browser/Android Back button ---------- */
  P.push = function (entry) {
    ui.stack.push(entry);
    ui.sticky = {};
    try { history.pushState({ lo: ui.stack.length }, ''); } catch (e) { /* ignore */ }
    P.renderOverlays();
  };
  P.replaceTop = function (entry) { ui.stack[ui.stack.length - 1] = entry; P.renderOverlays(); };
  P.popN = function (k) {
    k = Math.min(k, ui.stack.length);
    if (!k) return;
    ui.stack.length -= k;
    ui.skipPop += 1;
    try { history.go(-k); } catch (e) { ui.skipPop -= 1; }
    P.renderOverlays();
  };
  P.pop = () => P.popN(1);
  P.popAll = () => P.popN(ui.stack.length);
  window.addEventListener('popstate', () => {
    if (ui.skipPop > 0) { ui.skipPop -= 1; return; }
    if (ui.stack.length) { ui.stack.pop(); P.renderOverlays(); }
  });

  /* ---------- day handling ---------- */
  P.refreshDay = function (notice) {
    const t = P.getT();
    if (t === ui.T) return false;
    ui.T = t; ui.sticky = {}; P.hideSnack();
    if (notice) P.setBanner({ kind: 'info', msg: `Midnight passed — it is now ${LO.fmtLong(t)}. Sections and progress were recomputed.` });
    P.renderAll();
    return true;
  };
})();
