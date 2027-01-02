/* Perfil (solo en la app de Windows): nombre, foto de un campeón, Riot ID y resumen de My comps. Va en Ajustes y en un botón redondo de la barra de arriba.
 * Se guarda solo, en un archivo de la app en esta compu (perfil.json), así sigue después de actualizar, y viaja en el archivo de exportar e importar. El Riot ID es un texto: la app no lo usa para buscar nada. */
(() => {
  const aj = window.tftAjustes, perfil = window.tftPerfil;
  if (!aj || !perfil) return;
  const champs = window.TFT_DATA.champions.filter(c => perfil.img(c.id)), byId = Object.fromEntries(champs.map(c => [c.id, c]));
  const SERVERS = ['LAS', 'LAN', 'NA', 'BR', 'EUW', 'EUNE', 'TR', 'ME', 'KR', 'JP', 'OCE', 'SEA', 'TW', 'VN'];
  const css = `
.pf-btn{flex:none;width:36px;height:36px;padding:0;border:2px solid var(--line);border-radius:50%;background:var(--panel2);color:var(--muted);overflow:hidden;cursor:pointer}
.pf-btn:hover{border-color:var(--accent)}.pf-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.pf-pic img,.pf-pic svg{display:block;width:100%;height:100%;object-fit:cover}.pf-pic svg{fill:currentColor}
.pf-top{display:flex;align-items:center;gap:16px;margin-bottom:18px}.pf-top .pf-pic{flex:none;width:76px;height:76px;border:2px solid var(--accent);border-radius:50%;background:var(--panel2);color:var(--muted);overflow:hidden}
.pf-top b{display:block;font-size:20px;line-height:1.25;overflow-wrap:anywhere}
.pf-f{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 96px;gap:12px}.pf-f label{display:block;font-size:13px;font-weight:600}
.pf-f :is(input,select){display:block;width:100%;height:38px;margin-top:6px;padding:0 10px;box-sizing:border-box;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:14px system-ui,"Segoe UI",sans-serif}
.pf-f :is(input,select):focus{outline:none;border-color:var(--accent)}
.aj .pf-h{margin:20px 0 8px;font-size:13px;font-weight:600;color:var(--text)}
.pf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:8px}
.pf-grid button{aspect-ratio:1;padding:0;border:2px solid transparent;border-radius:50%;background:var(--panel2);overflow:hidden;cursor:pointer}
.pf-grid button:hover{border-color:var(--muted)}.pf-grid button[aria-pressed="true"]{border-color:var(--accent)}.pf-grid img{display:block;width:100%;height:100%;object-fit:cover}

.pf-top>div:nth-child(2){flex:1;min-width:0}.pf-top .btn{flex:none}
.aj .pf-ok{display:flex;align-items:center;gap:6px;margin-top:6px;min-height:18px}.pf-ok svg{flex:none;width:16px;height:16px;fill:none;stroke:var(--accent);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.aj .pf-ok.bad{color:var(--text);font-weight:600}
@media (max-width:560px){.pf-f{grid-template-columns:minmax(0,1fr)}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const WHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.5" r="4"/><path d="M4 24c0-5 3.6-8 8-8s8 3 8 8z"/></svg>';

  const tab = document.createElement('button'); tab.dataset.tab = 'profile'; tab.setAttribute('role', 'tab'); tab.textContent = 'Profile';
  aj.dlg.querySelector('nav').prepend(tab);
  const sec = document.createElement('section'); sec.dataset.p = 'profile'; sec.hidden = true;
  sec.innerHTML = `<h3>Profile</h3><div class="pf-top"><div class="pf-pic"></div><div><b></b><p class="pf-sum"></p><p class="pf-ok" role="status"></p></div><button class="btn" data-pf="edit"></button></div>
<div class="pf-edit"><div class="pf-f"><label>Name<input name="name" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Your name"></label>
<label>Riot ID (optional)<input name="riot" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Name#TAG"></label>
<label>Server<select name="server"><option value="">None</option>${SERVERS.map(s => `<option>${s}</option>`).join('')}</select></label></div>
<p class="pf-h">Picture</p><div class="pf-grid"></div></div><p class="pf-h">Only on this PC</p><p>Nobody else sees it, and it stays when the app updates. Export and Import take it to another PC together with My comps.</p>`;
  aj.dlg.querySelector('nav').after(sec);
  const grid = sec.querySelector('.pf-grid');
  const pic = id => { const i = document.createElement('img'); i.src = perfil.img(id); i.alt = ''; i.loading = 'lazy'; i.draggable = false; return i; };
  champs.slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.champ = c.id; b.title = c.name; b.setAttribute('aria-label', c.name); b.append(pic(c.id)); grid.append(b);
  });
  const btn = document.createElement('button'); btn.className = 'pf-btn pf-pic'; btn.id = 'btnProfile';
  document.getElementById('btnApp').after(btn);

  let me = perfil.load() || {}, editing = false, timer = 0, failed = false;
  const empty = () => !perfil.clean(me);
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>';
  const when = t => { const d = new Date(t), h = d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? `today at ${h}` : `${d.toLocaleDateString('en', { month: 'short', day: 'numeric' })} at ${h}`; };
  // el tilde sale solo cuando la app confirmó que escribió el archivo
  function status() {
    const e = sec.querySelector('.pf-ok'); e.classList.toggle('bad', failed);
    if (timer) e.textContent = 'Saving…';
    else if (failed) e.textContent = 'Not saved. Change something to try again.';
    else if (me.at) { e.innerHTML = TICK; e.append(`Saved ${when(me.at)}`); }
    else e.textContent = '';
  }
  function sum() {
    const comps = perfil.comps(), n = {};
    comps.forEach(c => new Set([...(c.units || []), ...(c.early || [])].map(u => u.id)).forEach(id => { n[id] = (n[id] || 0) + 1; }));
    const top = Object.keys(n).filter(id => byId[id]).sort((a, b) => n[b] - n[a] || byId[b].cost - byId[a].cost).slice(0, 3).map(id => byId[id].name);
    return !comps.length ? 'No comps in My comps yet' : `${comps.length} ${comps.length === 1 ? 'comp' : 'comps'} in My comps` + (top.length ? ` · Most used: ${top.join(', ')}` : '');
  }
  function paint() {
    const ok = byId[me.champ];
    [btn, sec.querySelector('.pf-pic')].forEach(e => { if (ok) e.replaceChildren(pic(me.champ)); else e.innerHTML = WHO; });
    btn.title = me.name || 'Profile'; btn.setAttribute('aria-label', me.name ? `Profile: ${me.name}` : 'Profile');
    sec.querySelector('.pf-top b').textContent = me.name || 'No name yet';
    sec.querySelector('.pf-sum').textContent = [me.riot, me.server].filter(Boolean).concat(sum()).join(' · ');
    grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.champ === me.champ)));
    sec.querySelector('.pf-edit').hidden = !editing; sec.querySelector('[data-pf]').textContent = editing ? 'Done' : 'Edit';
    status();
  }
  function commit() { // guarda ya lo que esté esperando
    if (!timer) return;
    clearTimeout(timer); timer = 0;
    const at = perfil.save(perfil.clean(me) || {});
    failed = !at; if (at) me.at = at;
    paint();
  }
  const save = () => { clearTimeout(timer); timer = setTimeout(commit, 400); paint(); };
  const edit = on => { commit(); editing = on; paint(); };
  sec.querySelector('[data-pf]').addEventListener('click', () => { edit(!editing); if (editing) fields[0].focus(); });
  aj.dlg.addEventListener('close', () => edit(false));
  addEventListener('pagehide', commit);
  const fields = [...sec.querySelectorAll('input, select')];
  fields.forEach(f => { f.value = me[f.name] || ''; f.addEventListener('input', () => { me[f.name] = f.value; save(); }); });
  // tocar la foto elegida la saca
  grid.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { me.champ = me.champ === b.dataset.champ ? '' : b.dataset.champ; save(); } });
  btn.addEventListener('click', () => { edit(empty()); aj.open('profile'); }); // sin perfil todavía, abre directo para completarlo
  tab.addEventListener('click', () => edit(editing || empty()));
  paint();
})();
