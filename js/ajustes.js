/* Ajustes (solo en la app de Windows): notificaciones, versión nueva y opciones. Se abre con el engranaje de la barra de arriba.
 * Los datos los guarda la app (desktop/main.js); acá solo se muestran y se piden los cambios. */
(() => {
  const app = window.tftApp || window.tftAppDemo, gear = document.getElementById('btnApp');
  if (!app || !app.onState || !gear) return;
  const css = `
#btnApp{position:relative}
#btnApp .n{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:var(--accent-fill);color:#111;font:700 11px/18px system-ui,"Segoe UI",sans-serif;text-align:center}
#btnApp .n[hidden]{display:none}
.aj{width:min(680px,calc(100vw - 24px));height:min(520px,calc(100vh - 24px));padding:0;border:1px solid var(--line);border-radius:16px;background:var(--panel);color:var(--text);box-shadow:0 18px 50px rgba(0,0,0,.6);overflow:hidden}
.aj::backdrop{background:rgba(0,0,0,.55)}
.aj-in{display:grid;grid-template:auto minmax(0,1fr)/170px minmax(0,1fr);height:100%}
.aj header{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;padding:14px 14px 14px 20px;border-bottom:1px solid var(--line)}
.aj h2{margin:0;font-size:18px}.aj h3{margin:0 0 12px;font-size:16px;color:var(--text);text-transform:none;letter-spacing:0}
.aj nav{display:flex;flex-direction:column;gap:4px;padding:12px;border-right:1px solid var(--line)}
.aj nav button{display:flex;justify-content:space-between;align-items:center;min-height:38px;padding:0 12px;border:0;border-radius:9px;background:none;color:var(--muted);font:600 14px system-ui,"Segoe UI",sans-serif;text-align:left;cursor:pointer}
.aj nav button:hover{color:var(--text);background:var(--hover)}.aj nav button[aria-selected="true"]{background:var(--panel2);color:var(--text)}
.aj nav .n{color:var(--accent)}
.aj section{padding:18px 20px;overflow:auto}.aj section[hidden]{display:none}
.aj p{margin:0;color:var(--muted);font-size:13px;line-height:1.45}
.aj-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--line)}.aj-row:last-child{border:0}
.aj-row b{display:block;font-size:14px}
.aj-sw{flex:none;width:44px;height:26px;padding:3px;border:0;border-radius:13px;background:var(--line);cursor:pointer;transition:background .15s}
.aj-sw::before{content:"";display:block;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s cubic-bezier(.34,1.7,.5,1)}
.aj-sw[aria-checked="true"]{background:var(--accent-fill)}.aj-sw[aria-checked="true"]::before{transform:translateX(18px);background:#111}
.aj-list{list-style:none;margin:0;padding:0}.aj-list li{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:2px 10px;padding:12px 0;border-bottom:1px solid var(--line);font-size:14px}
.aj-list li::before{content:"";width:8px;height:8px;margin-top:6px;border-radius:50%}.aj-list li.new::before{background:var(--accent)}
.aj-list p,.aj-list .btn{grid-column:2}.aj-list .btn{justify-self:start;margin-top:8px}.aj-list time{color:var(--muted);font-size:12px}
.aj-head{display:flex;justify-content:space-between;align-items:flex-start}
.aj .aj-big{color:var(--text);font-size:22px;font-weight:700;margin:0 0 4px}.aj-bar{height:8px;margin:14px 0 0;border-radius:4px;background:var(--line);overflow:hidden}.aj-bar i{display:block;height:100%;background:var(--accent)}
.aj kbd{padding:2px 7px;border:1px solid var(--line);border-radius:6px;background:var(--panel2);font:600 12px system-ui,"Segoe UI",sans-serif;white-space:nowrap}
.aj :is(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:560px){.aj-in{grid-template:auto auto minmax(0,1fr)/minmax(0,1fr)}.aj nav{flex-direction:row;border-right:0;border-bottom:1px solid var(--line)}.aj nav button{gap:6px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const row = (id, t, d) => `<div class="aj-row"><div><b id="aj-${id}">${t}</b><p>${d}</p></div><button class="aj-sw" role="switch" aria-labelledby="aj-${id}" data-set="${id}"></button></div>`;
  const key = (t, k) => `<div class="aj-row"><b>${t}</b><kbd>${k}</kbd></div>`;
  const dlg = document.createElement('dialog');
  dlg.className = 'aj'; dlg.setAttribute('aria-label', 'Settings');
  dlg.innerHTML = `<div class="aj-in"><header><h2>Settings</h2><button class="btn icon" data-do="close" aria-label="Close settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
<nav role="tablist" aria-label="Settings"><button role="tab" data-tab="notices">Notifications<span class="n"></span></button><button role="tab" data-tab="updates">Updates</button><button role="tab" data-tab="general">General</button></nav>
<section data-p="notices"><div class="aj-head"><h3>Notifications</h3><button class="btn small" data-do="clear">Clear all</button></div><ul class="aj-list"></ul></section>
<section data-p="updates"><h3>Updates</h3><div class="aj-up" aria-live="polite"><p class="aj-big"></p><p class="aj-txt"></p><div class="aj-bar"><i></i></div></div><div class="aj-row"><p>The app never updates by itself or during a match.</p><button class="btn" data-do="update"></button></div>
${row('avisosWindows', 'Windows notifications', 'Tell me about a new version when this window is not in front.')}</section>
<section data-p="general"><h3>General</h3>${row('pantallaCompleta', 'Full screen, no borders', 'Uses the whole screen, taskbar included. Turn it off for a normal window. Shortcut: F11.')}${row('abrirConTft', 'Open only with TFT', 'Starts with Windows, hidden, and shows up when you open the game.')}${row('locked', 'Clicks go through the overlay', 'Your clicks reach the game even on top of the overlay. Shortcut: Ctrl+Shift+L.')}
${key('Start match, hide or show the overlay', 'Ctrl+Shift+O')}
<div class="aj-row"><div><b>Quit TFT Builder</b><p>Closing the window leaves it running next to the clock.</p></div><button class="btn" data-do="quit">Quit</button></div></section></div>`;
  document.body.append(dlg);
  const $ = s => dlg.querySelector(s), $$ = s => [...dlg.querySelectorAll(s)];
  gear.className = 'btn icon'; gear.title = 'Settings';
  gear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/><circle cx="12" cy="12" r="6.6"/></svg><span class="n" hidden></span>';

  let state = { notices: [], settings: {} }, up = {}, tab = 'notices';
  const ago = t => { const m = Math.round((Date.now() - t) / 60000), f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    return m < 1 ? 'now' : m < 60 ? f.format(-m, 'minute') : m < 1440 ? f.format(-Math.round(m / 60), 'hour') : f.format(-Math.round(m / 1440), 'day'); };
  function paintNotices() {
    const list = state.notices, fresh = list.filter(n => !n.read).length, badge = gear.querySelector('.n');
    badge.hidden = !fresh; badge.textContent = fresh; $('nav .n').textContent = fresh || '';
    gear.setAttribute('aria-label', fresh ? `Settings, ${fresh} new notifications` : 'Settings');
    $('[data-do="clear"]').hidden = !list.length;
    $('.aj-list').replaceChildren(...(list.length ? list : [null]).map(n => {
      const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('p'), t = document.createElement('time');
      if (!n) { p.textContent = 'Nothing yet. New versions and new comps will show up here.'; li.append(p); return li; }
      li.classList.toggle('new', !n.read); b.textContent = n.title; p.textContent = n.body;
      t.textContent = ago(n.at); t.dateTime = new Date(n.at).toISOString(); t.title = new Date(n.at).toLocaleString('en');
      li.append(b, t, p);
      if (n.version && n.version === up.version && up.status === 'available') { const go = document.createElement('button'); go.className = 'btn small update'; go.textContent = 'Update now'; go.dataset.do = 'update'; li.append(go); }
      return li;
    }));
  }
  function paintUpdate() {
    const s = up.status, v = up.version, go = $('section [data-do="update"].btn:not(.small)');
    $('.aj-big').textContent = { available: `Version ${v} is out`, downloading: `Downloading ${v}`, ready: `Version ${v} is ready` }[s] || `Version ${state.version || ''}`;
    $('.aj-txt').textContent = { available: `You have ${state.version}. Your comps stay as they are.`, downloading: `${up.percent || 0}%. You can keep using the app.`, ready: 'The app closes and opens again by itself.', checking: 'Checking for updates…',
      none: 'You have the latest version.', error: 'Could not reach the update server. Check your connection and try again.' }[s] || (state.updates ? '' : 'This is a test copy: it does not look for updates.');
    $('.aj-bar').hidden = s !== 'downloading'; $('.aj-bar i').style.width = `${up.percent || 0}%`;
    go.textContent = { available: 'Update now', ready: 'Restart and update', downloading: 'Downloading…', checking: 'Checking…' }[s] || 'Check for updates';
    go.disabled = !state.updates || s === 'downloading' || s === 'checking'; go.classList.toggle('update', s === 'available' || s === 'ready');
  }
  function paint() { paintNotices(); paintUpdate(); $$('[data-set]').forEach(b => b.setAttribute('aria-checked', String(!!state.settings[b.dataset.set]))); }
  function show(t) {
    tab = t; $$('nav button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t))); $$('section').forEach(s => { s.hidden = s.dataset.p !== t; });
  }
  // al salir de la lista quedan leídas, así mientras se mira se ve cuáles son las nuevas
  const seen = () => { if (tab === 'notices' && state.notices.some(n => !n.read)) app.set('read', true); };
  const open = t => { show(t); paint(); dlg.showModal(); };
  gear.addEventListener('click', () => open(state.notices.some(n => !n.read) || tab === 'profile' ? 'notices' : tab));
  window.tftAjustes = { dlg, open }; // js/perfil.js suma su parte
  dlg.addEventListener('close', seen);
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return dlg.close(); // afuera del cuadro
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab && b.dataset.tab !== tab) { seen(); show(b.dataset.tab); }
    else if (b.dataset.set) app.set(b.dataset.set, b.getAttribute('aria-checked') !== 'true');
    else if (b.dataset.do === 'close') dlg.close();
    else if (b.dataset.do === 'update') app.update();
    else if (b.dataset.do === 'clear' || b.dataset.do === 'quit') app.set(b.dataset.do, true);
  });
  app.onUpdate(s => { up = s; paint(); });
  app.onState(s => { state = s; paint(); });
  show(tab); paint(); app.ready();
})();
