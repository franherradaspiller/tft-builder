/* TFT Builder — Set 19
 * Tablero editable + lista de composiciones editable (se guarda en el navegador).
 */
(() => {
  const D = window.TFT_DATA;
  const CDN = 'https://cdn.metatft.com/file/metatft/';
  const img = {
    champ: id => `${CDN}champions/${id.toLowerCase()}.png`,
    // íconos de rasgos vectorizados (tools/vectorize-traits.js)
    trait: id => `img/traits/${id.replace(/[^\w-]/g, '_')}.svg`,
    item: id => `${CDN}items/${id.toLowerCase()}.png`,
    aug: name => `${CDN}augments/${encodeURIComponent(name)}.png`,
    // íconos vectorizados con la misma estética (tools/vectorize-augments.js); si falta, la foto de MetaTFT
    augOf: id => `img/augments/${id.replace(/[^\w-]/g, '_')}.svg`,
  };
  const ROWS = 4, COLS = 7, MAX_ITEMS = 3;
  const TIERS = ['S', 'A', 'B', 'C', 'X'];
  const TIER_NAMES = { S: 'S', A: 'A', B: 'B', C: 'C', X: 'Situational' };
  const STORE = 'tftb.set19.comps.v1';

  const champById = Object.fromEntries(D.champions.map(c => [c.id, c]));
  const UNLOCKS = window.TFT_UNLOCKS || {}; // requisitos de los campeones desbloqueables (data/unlocks19.js)
  const UNLOCK_LEVELS = window.TFT_UNLOCK_LEVELS || {}; // nivel mínimo para desbloquearlos (data/unlocks19.js)
  const levelTag = id => (UNLOCK_LEVELS[id] ? `<span class="ulevel" title="You must be this level or higher to unlock it">Level ${UNLOCK_LEVELS[id]}${UNLOCK_LEVELS[id] < 10 ? '+' : ''}</span>` : '');
  const traitById = Object.fromEntries(D.traits.map(t => [t.id, t]));
  // Beach Pop viene sin escalones en los datos de MetaTFT (steps vacío): en el juego son 3/5/7
  // (confirmado en tftraits.com). Sin esto nunca se ve activo ni se puede elegir como emblema.
  if (traitById.DA_OceanSong19 && !traitById.DA_OceanSong19.steps.length)
    traitById.DA_OceanSong19.steps = [{ min: 3, style: 1 }, { min: 5, style: 3 }, { min: 7, style: 4 }];
  const itemById = Object.fromEntries([...D.items, ...D.components].map(i => [i.id, i]));
  const traitByName = Object.fromEntries(D.traits.map(t => [t.name.toLowerCase(), t.id]));
  // "X Emblem" (o "Emblema de X") -> rasgo X
  D.items.filter(i => i.emblem).forEach(i => {
    const n = i.name.replace(/^Emblema de |\s*Emblem$/gi, '').toLowerCase();
    i.trait = traitByName[n] || null;
  });

  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const clone = o => JSON.parse(JSON.stringify(o));
  // Hace usable con teclado un elemento que no es <button>: Tab llega, Enter o Espacio hacen clic
  function teclado(node, label) {
    node.tabIndex = 0; node.setAttribute('role', 'button');
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('keydown', e => { if (e.target === node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); node.click(); } });
  }

  // ---------------- Estado ----------------
  // Dos listas:
  //  - Tier list (fija): las composiciones de TFTAcademy. No se guardan ni se editan; si tocás su tablero,
  //    el cambio es temporal hasta que la guardes en "Mis comps".
  //  - Mis comps: las tuyas, editables y guardadas en el navegador (MINE_STORE).
  const MINE_STORE = 'tftb.set19.mine.v1';
  const normalize = c => {
    [...(c.units || []), ...(c.early || [])].forEach(u => {
      if (!u.star) u.star = 1;
      if (!Array.isArray(u.items)) u.items = [];
    });
    if (!c.early) c.early = [];
    return c;
  };
  // Tier de consenso entre fuentes (data/fuentes19.js, lo genera tools/fuentes.js cada semana).
  // Si no está, queda el tier de TFTAcademy que trae set19.js.
  const SOURCES = window.TFT_SOURCES || null;
  // Versión original de una comp de la tier list (con el tier de consenso): se usa al cargar y para restaurarla
  const fixedBase = orig => {
    const c = clone(orig);
    const src = SOURCES && SOURCES.comps && SOURCES.comps[c.id];
    if (src) { c.sources = src; if (src.tier) c.tier = src.tier; }
    return normalize({ ...c, fixed: true });
  };
  // Comps de las tres páginas (data/comps19.js, lo regenera todos los días tools/comps-paginas.js), cada una con
  // el tier que le pone su página. Si el archivo no está, quedan las de set19.js.
  const PAGES = window.TFT_COMPS && window.TFT_COMPS.comps.length ? window.TFT_COMPS : null;
  const SITES = (PAGES && PAGES.paginas) || {};
  const ORIG_COMPS = PAGES ? PAGES.comps : window.TFT_DEFAULT_COMPS;
  // también las viejas de set19.js: hay copias en «My comps» que salieron de ellas
  const origOf = id => ORIG_COMPS.find(x => x.id === id) || window.TFT_DEFAULT_COMPS.find(x => x.id === id);
  const fixedComps = ORIG_COMPS.map(fixedBase);
  const fixedIds = new Set([...fixedComps, ...window.TFT_DEFAULT_COMPS].map(c => c.id));
  let myComps = loadMine();
  myComps.forEach(normalize);
  let comps = [...fixedComps, ...myComps];        // todas, para buscar la activa
  const syncAll = () => { comps = [...fixedComps, ...myComps]; };
  let listTab = 'tier';                            // 'tier' | 'mine' | 'emblems'
  let myEmblems = [];                              // rasgos de los emblemas elegidos (pestaña Emblems, sin límite, se pueden repetir)
  // solapa vertical de tier elegida: arranca en el primer tier que tenga composiciones
  // página elegida en la tier list: 'all' o una de SITES
  let site = 'all';
  try { site = localStorage.getItem('tft-pagina') || 'all'; } catch { /* sin almacenamiento */ }
  if (!SITES[site]) site = 'all';
  const siteComps = () => fixedComps.filter(c => site === 'all' || c.source === site);
  let tierTab = ['S', 'A', 'B', 'C', 'X'].find(t => siteComps().some(c => c.tier === t)) || 'S';

  function loadMine() {
    try {
      const mine = JSON.parse(localStorage.getItem(MINE_STORE));
      if (Array.isArray(mine)) return mine;
    } catch { /* sigue abajo */ }
    // Primera vez con pestañas: pasar a "Mis comps" las composiciones que habías creado vos
    let old = null;
    try { old = JSON.parse(localStorage.getItem(STORE)); } catch { /* nada */ }
    const fixed = new Set(window.TFT_DEFAULT_COMPS.map(c => c.id));
    const mine = Array.isArray(old) ? old.filter(c => c && !fixed.has(c.id)) : [];
    try { localStorage.setItem(MINE_STORE, JSON.stringify(mine)); } catch { /* sin almacenamiento: sigue en memoria */ }
    return mine;
  }
  let activeId = null, overlayId = null; // overlayId: la última comp que se le avisó al overlay
  let board = [];                // [{id,row,col,star,items}]
  let costTab = D.champions.reduce((m, c) => Math.min(m, c.cost), Infinity); // solapa de coste elegida
  let unlockFilter = 'todos'; // 'todos' | 'normales' | 'desbloq'
  let editMode = false;
  // Pantalla táctil (celular, tablet): se elige y se toca en vez de arrastrar
  const TOUCH = matchMedia('(pointer: coarse)').matches;
  let picked = null;             // lo elegido para ubicar con un toque: { type: 'item' | 'cell', ... }
  // Cada composición tiene dos tableros: early (comp.early) y late (comp.units)
  const STAGES = { early: 'early', late: 'units' };
  let stage = 'late';
  let freeBoards = { early: [], late: [] };   // tableros sueltos (sin comp seleccionada)

  // Guarda solo "Mis comps" (la tier list es fija)
  function save() {
    try { localStorage.setItem(MINE_STORE, JSON.stringify(myComps.map(({ dirty, ...c }) => c))); }
    catch { toast('Could not save: your browser is blocking storage'); }
  }
  const activeComp = () => comps.find(c => c.id === activeId) || null;
  const stageUnits = (c, s = stage) => (c ? c[STAGES[s]] || [] : freeBoards[s]);

  function commitBoard() {
    const c = activeComp();
    if (c && c.fixed) return copyFixedToMine(c);   // las de la tier list no se tocan: el cambio va a una copia
    else if (c) { c[STAGES[stage]] = clone(board); save(); }
    else freeBoards[stage] = clone(board);
    renderAll();
  }
  // Al cambiar algo de una composición de la tier list se crea sola una copia en "Mis comps"
  // con ese cambio, y la original queda como venía de la página.
  function copyFixedToMine(c) {
    const orig = origOf(c.id);
    const base = normalize(clone(orig || c));
    const { fixed, dirty, trend, ...rest } = base;
    rest[STAGES[stage]] = clone(board);
    let name = c.name + ' (mine)';
    for (let i = 2; myComps.some(m => m.name === name); i++) name = `${c.name} (mine ${i})`;
    const mine = { ...rest, id: 'u' + Date.now(), name, tier: 'B', situationalTier: null, trend: null, from: c.id };
    resetFixedComp(c);
    myComps.push(mine); save(); syncAll();
    activeId = mine.id; listTab = 'mine';
    renderAll();
    toast('Tier list comps can\'t be edited: a copy was saved to My comps');
  }
  // Copia la composición activa (de la tier list) a "Mis comps"
  function saveAsMine() {
    const c = activeComp();
    if (!c) return;
    const name = prompt('Name to save it in My comps:', c.name);
    if (!name) return;
    const { fixed, dirty, carry, trend, ...rest } = clone(c);
    const mine = { ...rest, id: 'u' + Date.now(), name, tier: 'B', situationalTier: null, trend: null, carry, from: c.id };
    myComps.push(mine); save(); syncAll();
    resetFixedComp(c); // la de la tier list vuelve a su versión original
    activeId = mine.id; listTab = 'mine';
    board = clone(stageUnits(mine));
    renderAll();
    toast('Saved to My comps');
  }
  function resetFixed() {
    const c = activeComp();
    if (!c || !origOf(c.id)) return;
    resetFixedComp(c);
    board = clone(stageUnits(c));
    renderAll();
  }

  function setStage(s) {
    if (s === stage) return;
    stage = s;
    board = clone(stageUnits(activeComp()));
    renderAll();
  }
  function renderTabs() {
    const c = activeComp();
    document.querySelectorAll('#stageTabs .tab').forEach(t => {
      const s = t.dataset.stage;
      t.classList.toggle('active', s === stage);
      t.setAttribute('aria-selected', s === stage);
      const n = (s === stage ? board : stageUnits(c, s)).length;
      t.innerHTML = `<span class="dot"></span>${s === 'early' ? 'Early' : 'Late'} <span class="n">${n}</span><span class="curve"></span>`;
    });
  }

  // ---------------- Tablero ----------------
  const unitAt = (r, c) => board.find(u => u.row === r && u.col === c);

  function placeChamp(id, r, c) {
    const existing = unitAt(r, c);
    if (existing) board = board.filter(u => u !== existing);
    board.push({ id, row: r, col: c, star: 1, items: (D.bis[id] || []).slice() });
    commitBoard();
  }
  function firstFree(champ) {
    const order = champ && champ.tank ? [0, 1, 2, 3] : champ && champ.melee ? [1, 0, 2, 3] : [3, 2, 1, 0];
    const cols = [3, 2, 4, 1, 5, 0, 6];
    for (const r of order) for (const c of cols) if (!unitAt(r, c)) return { r, c };
    return null;
  }
  function addChamp(id) {
    const spot = firstFree(champById[id]);
    if (!spot) return toast('The board is full');
    placeChamp(id, spot.r, spot.c);
  }
  function moveUnit(from, r, c) {
    const u = unitAt(from.row, from.col);
    if (!u) return;
    const other = unitAt(r, c);
    if (other) { other.row = u.row; other.col = u.col; }
    u.row = r; u.col = c;
    commitBoard();
  }
  function removeUnit(r, c) { board = board.filter(u => !(u.row === r && u.col === c)); commitBoard(); }
  function addItem(itemId, r, c) {
    const u = unitAt(r, c);
    if (!u) return;
    if (u.items.length >= MAX_ITEMS) return toast('Max 3 items per champion');
    u.items.push(itemId);
    commitBoard();
  }

  // Carries y tanques principales de la composición elegida (las de Mis comps usan los de la original)
  function keyRoles() {
    const c = activeComp();
    const key = c && (c.key || (c.from && origOf(c.from)?.key));
    const roles = {};
    if (key) { key.tanks.forEach(id => (roles[id] = 'tank')); key.carries.forEach(id => (roles[id] = 'carry')); }
    return roles;
  }
  const ROLE_NAMES = { carry: 'Main carry', tank: 'Main tank' };
  function renderBoard() {
    const b = $('#board');
    b.innerHTML = '';
    const roles = keyRoles();
    $('#keyLegend').style.display = Object.keys(roles).length ? '' : 'none';
    for (let r = 0; r < ROWS; r++) {
      const row = el('div', 'brow' + (r % 2 ? ' odd' : ''));
      for (let c = 0; c < COLS; c++) {
        const u = unitAt(r, c);
        const champ = u && champById[u.id];
        const cell = el('div', 'cell' + (u ? ' filled' : ''));
        const hex = el('div', 'hexi' + (champ ? ' cost-' + champ.cost : ''));
        hex.innerHTML = `<div class="frame"></div><div class="inner"></div>`;
        if (champ) hex.querySelector('.inner').style.backgroundImage = `url(${img.champ(champ.id)})`;
        const role = champ && roles[champ.id];
        if (role) { cell.classList.add('key-' + role); hex.insertAdjacentHTML('afterbegin', '<div class="ring"></div>'); }
        cell.appendChild(hex);
        if (champ) {
          if (u.star > 1) cell.appendChild(el('div', 'stars s' + u.star, '★'.repeat(u.star)));
          if (UNLOCKS[champ.id]) cell.insertAdjacentHTML('beforeend', LOCK_SVG); // desbloqueable, igual que en la lista
          cell.appendChild(el('div', 'uname', champ.name));
          const its = el('div', 'uitems');
          u.items.forEach((iid, idx) => {
            const im = el('img'); im.src = img.item(iid); im.alt = itemById[iid]?.name || iid;
            im.title = (itemById[iid]?.name || iid) + ' — click to remove';
            im.addEventListener('click', e => { e.stopPropagation(); u.items.splice(idx, 1); commitBoard(); });
            its.appendChild(im);
          });
          cell.appendChild(its);
          cell.draggable = !TOUCH;
          cell.addEventListener('dragstart', e => drag(e, { type: 'cell', row: r, col: c }));
          cell.addEventListener('click', () => { u.star = u.star % 3 + 1; commitBoard(); });
          cell.addEventListener('contextmenu', e => { e.preventDefault(); if (!TOUCH) removeUnit(r, c); });
          // En pantallas táctiles: mantener apretado = elegir el campeón para moverlo o sacarlo
          longPress(cell, () => pick({ type: 'cell', row: r, col: c }, `${champ.name}: tap another hex to move it, or the champion list to remove it`));
          if (picked && picked.type === 'cell' && picked.row === r && picked.col === c) cell.classList.add('picked');
          hoverTip(cell, () => champTip(champ) + (role ? `<br><b class="key-tip ${role}">${ROLE_NAMES[role]}</b>` : ''));
        }
        dropTarget(cell, data => {
          if (data.type === 'champ') placeChamp(data.id, r, c);
          else if (data.type === 'cell') moveUnit(data, r, c);
          else if (data.type === 'item') addItem(data.id, r, c);
        });
        row.appendChild(cell);
      }
      b.appendChild(row);
    }
    renderBoardUnlocks();
  }
  // Qué hay que hacer para desbloquear los campeones desbloqueables de la comp (early y late) y los
  // sugeridos en «To reach 10»: todo junto, abajo del tablero
  function renderBoardUnlocks() {
    const box = $('#boardUnlocks');
    box.innerHTML = '';
    const c = activeComp();
    const other = stage === 'late' ? 'early' : 'late';
    const need = MAX_UNITS - board.length;
    const sugeridos = stage === 'late' && board.length && need > 0 ? fillPicks(c, need).map(p => p.id) : [];
    const ids = [...new Set([...board, ...(c ? stageUnits(c, other) : [])].map(u => u.id).concat(sugeridos))]
      .filter(id => UNLOCKS[id] && champById[id])
      .sort((a, b) => champById[a].cost - champById[b].cost || champById[a].name.localeCompare(champById[b].name));
    if (!ids.length) return;
    box.appendChild(el('div', 'board-augs-title', 'To unlock'));
    ids.forEach(id => {
      const ch = champById[id];
      const row = el('div', 'bunlock');
      row.innerHTML = `<div class="bunlock-head"><div class="pic cost-${ch.cost}"><img src="${img.champ(id)}" alt="" loading="lazy">${LOCK_SVG}</div><b>${esc(ch.name)}</b>${sugeridos.includes(id) && !board.some(u => u.id === id) ? '<span class="usug">Suggested</span>' : ''}${levelTag(id)}</div>` +
        UNLOCKS[id].map((r, i) => `<div class="bunlock-req">${i ? '<i>or:</i> ' : ''}${esc(r)}</div>`).join('');
      hoverTip(row, () => champTip(ch));
      box.appendChild(row);
    });
  }

  // ---------------- Rasgos ----------------
  function traitCounts(units) {
    const counts = {};
    const seen = new Set();
    units.forEach(u => {
      const ch = champById[u.id];
      if (!ch) return;
      if (!seen.has(u.id)) { seen.add(u.id); ch.traits.forEach(t => (counts[t] = (counts[t] || 0) + 1)); }
      u.items.forEach(i => { const it = itemById[i]; if (it && it.trait && !ch.traits.includes(it.trait)) counts[it.trait] = (counts[it.trait] || 0) + 1; });
    });
    return counts;
  }
  function traitState(t, n) {
    if (t.unique) return { style: n ? 6 : 0, active: n > 0 };
    let style = 0;
    t.steps.forEach(s => { if (n >= s.min) style = s.style; });
    return { style, active: style > 0 };
  }
  // Todos los rasgos a la vista, sin páginas: el recuadro del tablero se alarga lo que haga falta
  function renderTraits() {
    const box = $('#traits');
    box.innerHTML = '';
    const counts = traitCounts(board);
    const list = Object.entries(counts).map(([id, n]) => ({ t: traitById[id], n })).filter(x => x.t)
      .map(x => ({ ...x, ...traitState(x.t, x.n) }))
      .sort((a, b) => (b.active - a.active) || (a.t.unique - b.t.unique) || (b.style - a.style) || (b.n - a.n) || a.t.name.localeCompare(b.t.name));
    if (!list.length) { box.appendChild(el('div', 'hint', 'Add champions to see traits.')); return; }
    list.forEach(({ t, n, style, active }) => {
      const row = el('div', `trait s-${style}` + (active ? '' : ' off'));
      const steps = t.unique ? '' : t.steps.map(s => (n >= s.min ? `<b>${s.min}</b>` : s.min)).join(' / ');
      row.innerHTML = `<div class="ticon"><img src="${img.trait(t.id)}" alt=""></div>
        <div class="tcount">${n}</div>
        <div style="min-width:0"><div class="tname">${t.name}</div><div class="tsteps">${steps}</div></div>`;
      row.addEventListener('click', () => { $('#champSearch').value = t.name; renderCostFilter(); renderPool(); });
      hoverTip(row, () => `<b>${t.name}</b><br><span class="muted">${t.desc || ''}</span>`);
      box.appendChild(row);
    });
  }

  // ---------------- Campeones ----------------
  // Solapas «Coste N» arriba de la lista de campeones (mismo estilo que Early / Late)
  function renderCostFilter() {
    const box = $('#costTabs');
    box.innerHTML = '';
    const searching = !!$('#champSearch').value.trim();
    [...new Set(D.champions.map(c => c.cost))].sort((a, b) => a - b).forEach(cost => {
      const on = cost === costTab && !searching;
      const t = el('button', 'tab' + (on ? ' active' : ''), `<span class="dot" style="background:var(--c${cost})"></span>${cost}<span class="cost-word"> Cost</span><span class="curve"></span>`);
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', on);
      t.addEventListener('click', () => {
        costTab = cost;
        $('#champSearch').value = ''; // al cambiar de solapa se limpia la búsqueda
        renderCostFilter(); renderPool();
      });
      box.appendChild(t);
    });
  }
  function renderPool() {
    const q = $('#champSearch').value.trim().toLowerCase();
    const onBoard = new Set(board.map(u => u.id));
    const box = $('#pool');
    box.innerHTML = '';
    const shown = [];
    D.champions
      .filter(c => q || c.cost === costTab) // buscando, se ve en todos los costes

      .filter(c => !q || c.name.toLowerCase().includes(q) || c.traitNames.some(t => t.toLowerCase().includes(q)))
      .filter(c => unlockFilter === 'todos' || (unlockFilter === 'desbloq') === !!UNLOCKS[c.id])
      .forEach(c => {
        const locked = !!UNLOCKS[c.id];
        const d = el('div', `champ cost-${c.cost}` + (onBoard.has(c.id) ? ' onboard' : '') + (locked ? ' locked' : ''));
        d.innerHTML = `<div class="pic"><img src="${img.champ(c.id)}" alt="" loading="lazy">${locked ? LOCK_SVG : ''}</div><span>${c.name}</span>`;
        d.draggable = !TOUCH;
        d.addEventListener('dragstart', e => drag(e, { type: 'champ', id: c.id }));
        d.addEventListener('click', e => { if (e.detail > 1) return; addChamp(c.id); }); // doble clic = un solo campeón
        teclado(d, `Add ${c.name}`);
        hoverTip(d, () => champTip(c));
        box.appendChild(d);
        if (locked && unlockFilter === 'desbloq') shown.push(c);
      });
    renderUnlockList(shown);
  }
  // Con el filtro «Desbloqueables», abajo de la lista van los requisitos de cada uno
  // (así se ven también en el celular, donde no hay tooltip).
  function renderUnlockList(champs) {
    const box = $('#unlockList');
    box.innerHTML = '';
    champs.forEach(c => {
      const row = el('div', 'unlock-row');
      row.innerHTML = `<b>${esc(c.name)}</b> <span class="muted">· ${c.cost} gold</span> ${levelTag(c.id)}` +
        UNLOCKS[c.id].map((r, i) => `<div>${i ? '<i>or:</i> ' : ''}${esc(r)}</div>`).join('');
      box.appendChild(row);
    });
  }
  // soltar un campeón del tablero sobre la lista = sacarlo
  function setupPoolDrop() {
    dropTarget($('.pool'), data => { if (data.type === 'cell') removeUnit(data.row, data.col); }, ['cell']);
  }
  function champTip(c) {
    const req = UNLOCKS[c.id];
    return `<b>${c.name}</b> <span class="muted">· ${c.cost} gold</span><br>${c.traitNames.join(' · ')}` +
      (req ? `<div class="tip-unlock"><b>Unlockable.</b> ${levelTag(c.id)} Unlock: ${req.map(esc).join(' <i>or</i> ')}</div>` : '');
  }
  const LOCK_SVG = '<svg class="lock" viewBox="0 0 24 24" aria-label="Unlockable"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  // ---------------- Ítems ----------------
  // Solapas de ítems: daño físico (AD), daño mágico (AP), tanque y el resto
  const ITEM_TABS = [['ad', 'AD'], ['ap', 'AP'], ['tank', 'TANK'], ['otros', 'Other']];
  const ITEM_GROUP = {
    ad: ['Bloodthirster', 'Deathblade', 'EdgeOfNight', 'GiantSlayer', 'GuinsoosRageblade', 'HandOfJustice', 'InfinityEdge',
      'KrakensFury', 'LastWhisper', 'Quicksilver', 'RedBuff', 'SteraksGage', 'StrikersFlail', 'TitansResolve'],
    ap: ['ArchangelsStaff', 'BlueBuff', 'Crownguard', 'HextechGunblade', 'JeweledGauntlet', 'Morellonomicon', 'NashorsTooth',
      'RabadonsDeathcap', 'SpearOfShojin', 'VoidStaff'],
    tank: ['AdaptiveHelm', 'BrambleVest', 'DragonsClaw', 'Evenshroud', 'GargoyleStoneplate', 'IonicSpark', 'ProtectorsVow',
      'SpiritVisage', 'SteadfastHeart', 'SunfireCape', 'WarmogsArmor'],
  };
  const itemGroup = i => Object.keys(ITEM_GROUP).find(g => ITEM_GROUP[g].includes(i.id.split('_').pop())) || 'otros';
  let itemTab = 'ad'; // null = ninguna solapa elegida: se ven todos los ítems
  function renderItemTabs() {
    const box = $('#itemTabs');
    box.innerHTML = '';
    ITEM_TABS.forEach(([key, label]) => {
      const t = el('button', 'tab' + (key === itemTab ? ' active' : ''), `${label}<span class="curve"></span>`);
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', key === itemTab);
      // tocar la solapa activa la deselecciona (se ven todos); el doble clic cuenta como uno solo
      t.addEventListener('click', e => { if (e.detail > 1) return; itemTab = itemTab === key ? null : key; renderItems(); });
      box.appendChild(t);
    });
  }
  function renderItems() {
    renderItemTabs();
    const box = $('#items');
    box.innerHTML = '';
    const add = list => list.forEach(i => {
      const im = el('img'); im.src = img.item(i.id); im.alt = i.name; im.loading = 'lazy';
      im.draggable = !TOUCH;
      im.addEventListener('dragstart', e => drag(e, { type: 'item', id: i.id }));
      // tocar un ítem lo elige; después se toca el campeón que lo lleva (sirve en el celular)
      if (picked && picked.type === 'item' && picked.id === i.id) im.classList.add('picked');
      im.addEventListener('click', () => {
        if (picked && picked.type === 'item' && picked.id === i.id) return unpick();
        pick({ type: 'item', id: i.id }, `${i.name}: tap a champion on the board to give it`);
      });
      hoverTip(im, () => `<b>${i.name}</b>` + (i.from ? `<br><span class="muted">${i.from.map(f => itemById[f]?.name).join(' + ')}</span>` : ''));
      box.appendChild(im);
    });
    const normal = D.items.filter(i => !i.emblem);
    if (itemTab && itemTab !== 'otros') { add(normal.filter(i => itemGroup(i) === itemTab)); return; }
    add(itemTab ? normal.filter(i => itemGroup(i) === 'otros') : normal);
    box.appendChild(el('div', 'sep', 'Emblems'));
    add(D.items.filter(i => i.emblem));
    box.appendChild(el('div', 'sep', 'Components'));
    add(D.components);
  }
  function renderComponents() {
    const need = {};
    board.forEach(u => u.items.forEach(i => {
      const it = itemById[i];
      (it && it.from ? it.from : [i]).forEach(c => (need[c] = (need[c] || 0) + 1));
    }));
    const box = $('#components');
    box.innerHTML = '';
    const ids = Object.keys(need).sort((a, b) => need[b] - need[a]);
    if (!ids.length) { box.appendChild(el('div', 'empty', 'Drag items onto champions to see which components you need.')); return; }
    ids.forEach(id => {
      const d = el('div', 'comp-item', `<img src="${img.item(id)}" alt=""><b>${need[id]}</b>`);
      hoverTip(d, () => `<b>${itemById[id]?.name || id}</b>`);
      box.appendChild(d);
    });
  }

  // Aumentos: todos los del set, ordenados de más a menos recomendado para la composición.
  // Primero los de la guía de TFTAcademy, después los que van con sus rasgos y el resto por tier.
  const AUG = window.TFT_AUGMENTS || { augments: {}, comps: {} };
  const RARITY_NAMES = { silver: 'Silver', gold: 'Gold', prismatic: 'Prismatic' };
  const AUG_TABS = [['silver', 'Silver'], ['gold', 'Gold'], ['prismatic', 'Prismatic']];
  const TIER_RANK = { S: 0, A: 1, B: 2, C: 3 };
  let augTab = null, augQuery = ''; // null = ninguna rareza elegida: se ven todos los aumentos
  function augOrder(c) {
    const guide = c ? c.augments || AUG.comps[c.id] || AUG.comps[c.from] || [] : [];
    const units = c ? (c.units && c.units.length ? c.units : c.early || []) : [];
    const active = new Set(Object.entries(traitCounts(units)).filter(([id, n]) => traitById[id] && traitState(traitById[id], n).active).map(([id]) => id));
    return Object.entries(AUG.augments).map(([id, a]) => {
      const g = guide.indexOf(id);
      const trait = (a.traits || []).find(t => active.has(t));
      const group = g >= 0 ? 0 : trait ? 1 : 2;
      return { id, a, g, trait, group, key: [group, g >= 0 ? g : TIER_RANK[a.tier] ?? 4] };
    }).sort((x, y) => x.key[0] - y.key[0] || x.key[1] - y.key[1] || x.a.name.localeCompare(y.a.name));
  }
  function renderAugments() {
    const box = $('#augments');
    box.innerHTML = '';
    const c = activeComp();
    const tabs = $('#augTabs');
    tabs.innerHTML = '';
    AUG_TABS.forEach(([key, label]) => {
      const t = el('button', 'tab' + (key === augTab ? ' active' : ''), `${label}<span class="curve"></span>`);
      t.dataset.r = key;
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', key === augTab);
      t.addEventListener('click', e => { if (e.detail > 1) return; augTab = augTab === key ? null : key; renderAugments(); });
      tabs.appendChild(t);
    });
    const search = el('input', 'aug-search');
    search.placeholder = 'Search augment…';
    search.value = augQuery;
    search.addEventListener('input', () => { augQuery = search.value; fillAugList(list, c); });
    const note = el('div', 'aug-note', c ? 'Sorted from most to least recommended for <b>' + esc(c.name) + '</b>' : 'Pick a comp to sort them for it. For now they are sorted by tier.');
    const list = el('div', 'aug-list');
    box.append(search, note, list);
    renderBoardAugs(c);
    renderBoardItems(c);
    fillAugList(list, c);
  }
  // Los 3 aumentos principales de la guía, en vertical al lado del tablero
  function renderBoardAugs(c) {
    const box = $('#boardAugs');
    box.innerHTML = '';
    const ids = (c ? c.augments || AUG.comps[c.id] || AUG.comps[c.from] || [] : []).filter(id => AUG.augments[id]).slice(0, 3);
    if (!ids.length) return;
    box.appendChild(el('div', 'board-augs-title', 'Augments'));
    ids.forEach(id => {
      const a = AUG.augments[id];
      const d = el('div', 'aug big ' + (a.rarity || ''), `<img src="${img.augOf(id)}" alt="${esc(a.name)}" data-alt="${img.aug(a.img)}" onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else this.style.visibility='hidden'">`);
      hoverTip(d, () => `<b>${esc(a.name)}</b>${a.rarity ? ` <small>· ${RARITY_NAMES[a.rarity]}</small>` : ''}${a.tier ? ` <small>· Tier ${a.tier}</small>` : ''}${a.desc ? `<div class="aug-desc">${esc(a.desc)}</div>` : ''}`);
      box.appendChild(d);
    });
  }
  // Campeones que faltan para llegar a 10 en el tablero late: primero los que suma TFTAcademy para esa comp
  // (su tablero final y los de nivel 9/10, en data/fuentes19.js); si no alcanza, los que más suben los rasgos del tablero.
  const MAX_UNITS = 10;
  const stepsReached = (t, n) => t.steps.filter(s => n >= s.min).length;
  function fillPicks(c, need) {
    const onBoard = new Set(board.map(u => u.id));
    const src = c && SOURCES && SOURCES.comps && (SOURCES.comps[c.id] || (c.from && SOURCES.comps[c.from]));
    const picks = [];
    ((c && c.faltantes) || (src && src.faltantes) || []).forEach(f => {
      if (champById[f.id] && !onBoard.has(f.id) && !picks.some(p => p.id === f.id))
        picks.push({ id: f.id, why: f.fuente === 'tftacademy' ? 'TFTAcademy: in its final board' : 'TFTAcademy: add at level 9–10' });
    });
    if (picks.length < need) {
      const counts = traitCounts(board);
      D.champions.filter(ch => !onBoard.has(ch.id) && !picks.some(p => p.id === ch.id)).map(ch => {
        let score = 0;
        const ups = [];
        ch.traits.forEach(id => {
          const t = traitById[id], n = counts[id] || 0;
          if (!t || t.unique) return;
          if (stepsReached(t, n + 1) > stepsReached(t, n)) { score += 3; ups.push(`${t.name} ${n}→${n + 1}`); }
          else if (n) score += 1;
        });
        return { ch, score, ups };
      }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || b.ch.cost - a.ch.cost)
        .slice(0, need - picks.length)
        .forEach(x => picks.push({ id: x.ch.id, why: x.ups.length ? 'Raises ' + x.ups.join(', ') : 'Shares traits with this board' }));
    }
    return picks.slice(0, need);
  }
  function renderFill() {
    const box = $('#boardFill');
    box.innerHTML = '';
    const need = MAX_UNITS - board.length;
    if (stage !== 'late' || !board.length || need <= 0) return;
    const picks = fillPicks(activeComp(), need);
    if (!picks.length) return;
    box.appendChild(el('div', 'board-augs-title', `To reach ${MAX_UNITS} (+${need})`));
    const row = el('div', 'fill-row');
    picks.forEach(({ id, why }) => {
      const ch = champById[id], locked = !!UNLOCKS[id];
      const d = el('button', `champ cost-${ch.cost}` + (locked ? ' locked' : ''), `<div class="pic"><img src="${img.champ(id)}" alt="" loading="lazy">${locked ? LOCK_SVG : ''}</div><span>${esc(ch.name)}</span>`);
      d.type = 'button';
      d.addEventListener('click', () => addChamp(id));
      hoverTip(d, () => champTip(ch) + `<div class="muted">${esc(why)}</div>`);
      row.appendChild(d);
    });
    box.appendChild(row);
  }
  // Ítems a hacerse primero, en orden: los del carry principal, los del tanque principal, los del 2.º carry, etc.
  // (sale de los carries y tanques que marca la guía; si no hay, el de atrás con más ítems y el tanque de adelante)
  const ITEMS_SHOWN = 6;
  function itemPriority(c) {
    const units = c.units && c.units.length ? c.units : c.early || [];
    const unit = id => units.find(u => u.id === id);
    const key = c.key || (c.from && origOf(c.from)?.key);
    let carries = key ? key.carries.filter(unit) : [], tanks = key ? key.tanks.filter(unit) : [];
    if (!carries.length) { // el más de atrás con más ítems (y más caro)
      const k = units.filter(u => u.row >= 2 && u.items.length).sort((x, y) => y.row - x.row || y.items.length - x.items.length || champById[y.id].cost - champById[x.id].cost)[0] || carryOf(c);
      if (k) carries = [k.id];
    }
    if (!tanks.length) {
      const t = units.filter(u => u.row === 0 && !carries.includes(u.id) && u.items.length).sort((a, b) => b.items.length - a.items.length)[0];
      if (t) tanks = [t.id];
    }
    const order = [];
    for (let i = 0; i < Math.max(carries.length, tanks.length); i++) { if (carries[i]) order.push(carries[i]); if (tanks[i]) order.push(tanks[i]); }
    const seen = new Set(), out = [];
    order.forEach(id => unit(id).items.forEach(i => { if (itemById[i] && !seen.has(i)) { seen.add(i); out.push({ id: i, champ: id }); } }));
    return out.slice(0, ITEMS_SHOWN);
  }
  function renderBoardItems(c) {
    const box = $('#boardItems');
    box.innerHTML = '';
    const list = c ? itemPriority(c) : [];
    if (!list.length) return;
    box.appendChild(el('div', 'board-augs-title', 'Items'));
    list.forEach(({ id, champ }, n) => {
      const it = itemById[id];
      const d = el('div', 'bitem', `<img src="${img.item(id)}" alt="${esc(it.name)}"><span class="bitem-n">${n + 1}</span>`);
      hoverTip(d, () => `<b>${n + 1}. ${esc(it.name)}</b>` + (it.from ? `<br><span class="muted">${it.from.map(f => esc(itemById[f]?.name || '')).join(' + ')}</span>` : '')
        + `<br><span class="muted">For ${esc(champById[champ]?.name || '')}</span>`);
      box.appendChild(d);
    });
  }
  function fillAugList(list, c) {
    list.innerHTML = '';
    const q = augQuery.trim().toLowerCase();
    const rows = augOrder(c).filter(x => (!augTab || x.a.rarity === augTab) && (!q || x.a.name.toLowerCase().includes(q)));
    if (!rows.length) { list.appendChild(el('div', 'empty', 'No augments with that name.')); return; }
    rows.forEach((x, i) => {
      const { a } = x;
      const tags = (x.group === 0 ? '<span class="aug-tag rec">Recommended</span>' : '')
        + (x.group === 1 ? `<span class="aug-tag trait">${esc(traitById[x.trait].name)}</span>` : '');
      const row = el('div', 'aug-item ' + (a.rarity || '') + (x.group === 0 ? ' rec' : ''),
        `<span class="aug-n">${i + 1}</span><div class="aug ${a.rarity || ''}"><img src="${img.augOf(x.id)}" alt="" loading="lazy" data-alt="${img.aug(a.img)}" onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else this.style.visibility='hidden'"></div>`
        + `<div class="aug-name">${esc(a.name)}${tags ? '<div>' + tags + '</div>' : ''}</div><span class="aug-tier t${a.tier || 'X'}">${a.tier || '–'}</span>`);
      hoverTip(row, () => `<b>${esc(a.name)}</b>${a.rarity ? ` <small>· ${RARITY_NAMES[a.rarity]}</small>` : ''}${a.tier ? ` <small>· Tier ${a.tier}</small>` : ''}${a.desc ? `<div class="aug-desc">${esc(a.desc)}</div>` : ''}`);
      list.appendChild(row);
    });
  }

  // ---------------- Lista de composiciones ----------------
  function carryOf(comp) {
    const units = comp.units && comp.units.length ? comp.units : comp.early || [];
    if (!units.length) return null;
    const fixed = comp.carry && units.find(u => u.id === comp.carry);
    if (fixed) return fixed;
    return [...units].sort((a, b) => b.items.length - a.items.length || champById[b.id].cost - champById[a.id].cost)[0];
  }
  // Los 2 rasgos principales del tablero late (los de mayor nivel activo, sin rasgos únicos)
  function mainTraits(comp) {
    const units = comp.units && comp.units.length ? comp.units : comp.early || [];
    return Object.entries(traitCounts(units)).map(([id, n]) => ({ t: traitById[id], n }))
      .filter(x => x.t && !x.t.unique).map(x => ({ ...x, ...traitState(x.t, x.n) })).filter(x => x.active)
      .sort((a, b) => (b.style - a.style) || (b.n - a.n)).slice(0, 2);
  }
  // Qué dice cada fuente de una composición (tooltip)
  function sourcesTip(comp) {
    const st = comp.stats;
    if (SITES[comp.source]) return `<div class="tip-sources">${esc(SITES[comp.source].nombre)}: tier <b>${comp.tier === 'X' ? 'Situational' : comp.tier}</b>${st ? `<br>avg ${st.avg.toFixed(2)}${st.top4 != null ? ` · top 4 ${st.top4}%` : ''} · ${st.games.toLocaleString('en-US')} games` : ''}</div>`;
    const src = comp.sources;
    if (!src) return '';
    const m = src.metatft;
    const meta = m ? `${m.tier ? `<b>${m.tier}</b> · ` : ''}avg ${m.avg.toFixed(2)}${m.top4 != null ? ` · top 4 ${m.top4}%` : ''} · ${m.games.toLocaleString('en-US')} games` : '<span class="muted">no data</span>';
    return `<div class="tip-sources">TFTAcademy: ${src.tftacademy ? `<b>${src.tftacademy}</b>` : '<span class="muted">no data</span>'}<br>MetaTFT: ${meta}</div>`;
  }
  function compChip(comp) {
    const carry = carryOf(comp);
    const ch = carry && champById[carry.id];
    const chip = el('div', 'comp-chip' + (comp.id === activeId ? ' active' : ''));
    const traits = mainTraits(comp).map(({ t, n, style }) =>
      `<div class="circ trait-circ s-${style}" title="${esc(t.name)} ${n}"><img src="${img.trait(t.id)}" alt=""></div>`).join('');
    chip.innerHTML = `<div class="circ champ-circ ${ch ? 'cost-' + ch.cost : ''}" style="${ch ? `background-image:url(${img.champ(ch.id)})` : ''}">${ch && UNLOCKS[ch.id] ? LOCK_SVG : ''}</div>${traits}<div class="cname">${esc(comp.name)}</div>`;
    if (comp.fixed) {
      const badge = comp.tier === 'X' && comp.situationalTier ? ['xt', comp.situationalTier]
        : comp.trend === 'up' ? ['up', '▲'] : comp.trend === 'down' ? ['down', '▼'] : comp.trend === 'new' ? ['new', '+'] : null;
      if (badge) chip.appendChild(el('div', 'trend ' + badge[0], badge[1]));
    } else {
      const del = el('button', 'del', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>');
      del.title = 'Delete'; del.setAttribute('aria-label', 'Delete');
      del.title = 'Delete comp';
      del.addEventListener('click', e => { e.stopPropagation(); deleteComp(comp.id); });
      chip.appendChild(del);
    }
    if (comp.fixed && SITES[comp.source]) chip.querySelector('.cname').appendChild(el('span', 'csite', esc(SITES[comp.source].nombre)));
    chip.addEventListener('click', () => selectComp(comp.id));
    teclado(chip, comp.name);
    hoverTip(chip, () => `<b>${esc(comp.name)}</b><br><span class="muted">${esc(comp.style || '')}</span><br>${comp.units.map(u => esc(champById[u.id]?.name || '')).join(', ')}${sourcesTip(comp)}`);
    return chip;
  }
  // Compo vacía al final de My comps: tres círculos vacíos y un + en el del campeón; guarda el tablero actual como compo nueva
  function newCompChip() {
    const chip = el('button', 'comp-chip new-comp',
      '<div class="circ champ-circ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></div>'
      + '<div class="circ trait-circ"></div><div class="circ trait-circ"></div><div class="cname">New comp</div>');
    chip.type = 'button';
    chip.title = 'Save the current board as a new comp';
    chip.addEventListener('click', newComp);
    return chip;
  }
  const matches = q => c => !q || c.name.toLowerCase().includes(q) ||
    [...c.units, ...(c.early || [])].some(u => champById[u.id]?.name.toLowerCase().includes(q));

  function renderListTabs() {
    document.querySelectorAll('#listTabs .tab').forEach(t => {
      const on = t.dataset.list === listTab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
      const L = t.dataset.list;
      const label = { tier: 'Tier list', mine: 'My comps', emblems: 'Emblems' }[L];
      const n = L === 'tier' ? fixedComps.length : L === 'mine' ? myComps.length : myEmblems.length;
      // sin contador: con tres solapas no entra en el panel (el de la tier list ya está en las solapas S/A/B/C)
      t.innerHTML = `<span class="lbl">${label}</span><span class="curve"></span>`;
      t.title = `${label} (${n})`;
    });
    const ed = $('#btnEditMode');
    ed.style.display = listTab === 'mine' && myComps.length ? '' : 'none';
    if (listTab !== 'mine' && editMode) { editMode = false; ed.classList.remove('on'); ed.textContent = 'Edit'; }
  }

  // De qué página se ven las comps: todas juntas o una sola
  const siteDate = p => (p.actualizado ? p.actualizado.split('-').reverse().slice(0, 2).join('/') : '');
  function siteBar() {
    const wrap = el('div', 'site-wrap');
    const bar = el('div', 'site-bar');
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Source');
    [['all', 'All'], ...Object.entries(SITES).map(([k, p]) => [k, p.nombre])].forEach(([k, label]) => {
      const b = el('button', 'site-pill' + (k === site ? ' on' : ''), esc(label));
      b.type = 'button'; b.setAttribute('aria-pressed', k === site);
      b.addEventListener('click', () => {
        site = k;
        try { localStorage.setItem('tft-pagina', k); } catch { /* sin almacenamiento */ }
        if (!siteComps().some(c => c.tier === tierTab)) tierTab = TIERS.find(t => siteComps().some(c => c.tier === t)) || 'S';
        renderTierlist();
      });
      bar.appendChild(b);
    });
    const p = SITES[site];
    const note = el('div', 'sources-note', p ? `${esc(p.nombre)}${p.parche ? ` · patch ${esc(p.parche)}` : ''} · updated ${siteDate(p)}`
      : 'Each comp keeps the tier its own site gives it');
    wrap.append(bar, note);
    return wrap;
  }
  function renderTierlist() {
    renderListTabs();
    const q = $('#compSearch').value.trim().toLowerCase();
    const box = $('#tierlist');
    box.innerHTML = '';
    box.classList.toggle('editing', editMode);

    $('#compSearch').placeholder = listTab === 'emblems' ? 'Search emblem…' : 'Search comp or champion…';
    if (listTab === 'emblems') { renderEmblems(box, q); return; }
    if (listTab === 'mine') {
      const list = myComps.filter(matches(q));
      if (!myComps.length) box.appendChild(el('div', 'mine-empty',
        'You have no comps of your own yet.<br>Build a board and tap <b>+</b>, or open one from the <b>Tier list</b> and tap <b>Save to My comps</b>.'));
      else if (!list.length) box.appendChild(el('div', 'mine-empty', 'No comps match your search.'));
      const grid = el('div', 'mine-grid');
      list.forEach(c => grid.appendChild(compChip(c)));
      grid.appendChild(newCompChip());
      box.appendChild(grid);
      return;
    }

    if (PAGES) box.appendChild(siteBar());
    else if (SOURCES) {
      const p = SOURCES.parche || {};
      const d = SOURCES.actualizado ? SOURCES.actualizado.split('-').reverse().slice(0, 2).join('/') : '';
      const note = el('div', 'sources-note', `Tier = TFTAcademy + MetaTFT${p.metatft || p.tftacademy ? ` · patch ${esc(p.metatft || p.tftacademy)}` : ''}${d ? ` · updated ${d}` : ''}`);
      note.title = 'Average of both sources. S only if both rate it A or better and at least one S. Hover a comp to see each source.';
      box.appendChild(note);
    }
    // Solapas verticales: una por tier; cada una muestra solo sus composiciones.
    // Mientras se busca, se ven los resultados de todos los tiers.
    const wrap = el('div', 'vtier');
    const tabs = el('div', 'vtabs');
    tabs.setAttribute('role', 'tablist');
    const body = el('div', 'tier-body');
    TIERS.forEach(tier => {
      const on = tier === tierTab && !q;
      const n = siteComps().filter(c => c.tier === tier).length;
      const t = el('button', 'vtab' + (on ? ' active' : ''), `${tier}<span class="n">${n}</span>`);
      t.style.setProperty('--tc', `var(--t${tier})`);
      t.title = 'Tier ' + TIER_NAMES[tier];
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', on);
      t.addEventListener('click', () => { tierTab = tier; $('#compSearch').value = ''; renderTierlist(); });
      tabs.appendChild(t);
    });
    body.style.borderColor = q ? 'var(--line)' : `var(--t${tierTab})`;
    const list = siteComps().filter(c => q ? true : c.tier === tierTab).filter(matches(q));
    if (!list.length) body.appendChild(el('div', 'tier-empty', q ? 'No comps match your search.' : tierTab === 'S' ? 'No S tier comps this patch.' : 'Empty'));
    list.forEach(comp => body.appendChild(compChip(comp)));
    wrap.append(tabs, body);
    box.appendChild(wrap);
  }

  // ---------------- Emblemas ----------------
  // Elegís los emblemas que tenés (sin límite: arrancás con 3 y después suman espátulas, sartenes y
  // aumentos) y te dice, para cada composición de la tier list, si cada emblema sirve: activa un rasgo
  // nuevo o sube de escalón uno que ya juega. Ejemplo: Jazz 3/4 + emblema = 4/4 → sirve.
  // Pentakill 1/3 + emblema = 2/3 → no sirve.
  const EMBLEM_TRAITS = D.traits.filter(t => !t.unique && t.steps.length).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const stepIndex = (t, n) => t.steps.filter(s => n >= s.min).length;
  // Qué hace cada emblema elegido en una composición (sobre su tablero late)
  function emblemFit(comp) {
    const units = comp.units && comp.units.length ? comp.units : comp.early || [];
    const counts = traitCounts(units);
    const byTrait = {};
    myEmblems.forEach(id => (byTrait[id] = (byTrait[id] || 0) + 1));
    const rows = Object.entries(byTrait).map(([id, k]) => {
      const t = traitById[id];
      const n = counts[id] || 0;
      // el emblema va en un campeón que no tenga ya el rasgo
      const holders = units.filter(u => champById[u.id] && !champById[u.id].traits.includes(id)).length;
      const add = Math.min(k, holders);
      const before = stepIndex(t, n), after = stepIndex(t, n + add);
      const next = t.steps.find(s => s.min > n + add);
      return { t, k, n, m: n + add, up: after > before, steps: after - before, isNew: before === 0 && after > 0, used: n > 0, next: next && next.min };
    });
    return { rows, score: rows.filter(r => r.up).reduce((a, r) => a + r.steps, 0) };
  }
  function renderEmblems(box, q) {
    // Emblemas elegidos (agrupados: Jazz ×2)
    if (myEmblems.length) {
      const slots = el('div', 'emb-slots');
      const groups = {};
      myEmblems.forEach(id => (groups[id] = (groups[id] || 0) + 1));
      Object.entries(groups).forEach(([id, k]) => {
        const slot = el('button', 'emb-slot on', `<img src="${img.trait(id)}" alt=""><span>${esc(traitById[id].name)}${k > 1 ? ` ×${k}` : ''}</span><span class="x">×</span>`);
        slot.title = 'Remove one';
        slot.addEventListener('click', () => { myEmblems.splice(myEmblems.lastIndexOf(id), 1); renderTierlist(); });
        slots.appendChild(slot);
      });
      const clear = el('button', 'btn small ghost', 'Clear all');
      clear.addEventListener('click', () => { myEmblems = []; renderTierlist(); });
      slots.appendChild(clear);
      box.appendChild(slots);
    }
    // Selector (filtrado por la búsqueda)
    {
      const pick = el('div', 'emb-pick');
      EMBLEM_TRAITS.filter(t => !q || t.name.toLowerCase().includes(q)).forEach(t => {
        const b = el('button', 'emb-opt', `<img src="${img.trait(t.id)}" alt="">`);
        b.title = `${t.name} (${t.steps.map(s => s.min).join('/')})`;
        b.setAttribute('aria-label', t.name + ' Emblem');
        b.addEventListener('click', () => { myEmblems.push(t.id); $('#compSearch').value = ''; renderTierlist(); });
        pick.appendChild(b);
      });
      box.appendChild(pick);
    }
    if (!myEmblems.length) {
      box.appendChild(el('div', 'mine-empty', 'Pick the emblems you have (repeats allowed) to see which comps they <b>activate a trait</b> in or <b>push to the next breakpoint</b>.'));
      return;
    }
    // Composiciones ordenadas: primero las que más suben, después por tier
    const order = t => TIERS.indexOf(t);
    const list = fixedComps.map(c => ({ c, f: emblemFit(c) }))
      .sort((a, b) => b.f.score - a.f.score || order(a.c.tier) - order(b.c.tier));
    const good = list.filter(x => x.f.score > 0), rest = list.filter(x => !x.f.score);
    const grid = el('div', 'mine-grid emb-list');
    const add = to => ({ c, f }) => {
      const chip = compChip(c);
      chip.querySelector('.trend')?.remove();
      chip.prepend(el('div', 'emb-tier', c.tier === 'X' ? (c.situationalTier || 'X') : c.tier));
      const info = el('div', 'emb-fit');
      info.innerHTML = f.rows.map(r => {
        const top = r.t.steps[r.t.steps.length - 1].min;
        const txt = r.up ? `${esc(r.t.name)} ${r.n}→${r.m}${r.isNew ? ' (new)' : ''}${r.m > top ? ` (max ${top}, ${r.m - top} extra)` : ''}` : r.used ? `${esc(r.t.name)} ${r.n}→${r.m}${r.next ? ` (needs ${r.next})` : ''}` : `${esc(r.t.name)}: not used`;
        // escalones del rasgo (no son lineales: Jazz 2/3/4, Pentakill 3/5/7…); en negrita los que alcanza
        const ladder = r.t.steps.map(st => `<b class="${r.m >= st.min ? 'on' : ''}">${st.min}</b>`).join('/');
        return `<span class="${r.up ? 'ok' : 'no'}">${r.up ? '✓' : '✗'} ${txt} <span class="ladder">${ladder}</span></span>`;
      }).join('');
      chip.querySelector('.cname').after(info);
      to.appendChild(chip);
    };
    if (good.length) good.forEach(add(grid));
    else grid.appendChild(el('div', 'mine-empty', 'None of these emblems activate or upgrade a trait in any comp.'));
    if (rest.length) {
      const more = el('details', 'emb-rest');
      more.appendChild(el('summary', null, `No gain (${rest.length})`));
      const g2 = el('div', 'mine-grid emb-list');
      more.appendChild(g2);
      grid.appendChild(more);
      rest.forEach(add(g2));
    }
    box.appendChild(grid);
  }

  function selectComp(id) {
    if (activeId === id) { activeId = null; }
    else { if (!activeComp()) freeBoards[stage] = clone(board); activeId = id; }
    board = clone(stageUnits(activeComp()));
    renderAll();
    // en el celular la lista está arriba del tablero: al elegir una composición, ir al tablero
    if (activeId && matchMedia('(max-width: 800px)').matches) $('.center').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function newComp() {
    const name = prompt('Comp name:', 'My comp');
    if (!name) return;
    // toma los dos tableros que estás viendo (early y late)
    const cur = activeComp();
    const early = stage === 'early' ? board : stageUnits(cur, 'early');
    const late = stage === 'late' ? board : stageUnits(cur, 'late');
    const c = { id: 'u' + Date.now(), name, tier: 'B', situationalTier: null, trend: null, style: cur ? cur.style || '' : '', early: clone(early), units: clone(late), notes: '' };
    if (cur && cur.fixed) resetFixedComp(cur);   // la de la tier list queda como estaba
    myComps.push(c); save(); syncAll();
    activeId = c.id; listTab = 'mine';
    renderAll();
    toast('Saved to My comps');
  }
  function resetFixedComp(c) {
    const orig = origOf(c.id);
    if (orig) Object.assign(c, fixedBase(orig), { dirty: false });   // con su tier de consenso: no cambia de solapa
  }
  function deleteComp(id) {
    const c = myComps.find(x => x.id === id);
    if (!c || !confirm(`Delete "${c.name}" from My comps?`)) return;
    myComps = myComps.filter(x => x.id !== id); save(); syncAll();
    if (activeId === id) { activeId = null; board = clone(freeBoards[stage]); }
    renderAll();
  }

  // La misma comp en las otras páginas: la más parecida de cada una (al menos 60 % de campeones en común)
  function versionsOf(c) {
    const ids = new Set(c.units.map(u => u.id));
    const like = x => { const n = x.units.filter(u => ids.has(u.id)).length; return n / (ids.size + x.units.length - n || 1); };
    return Object.keys(SITES).map(k => (k === c.source ? c
      : fixedComps.filter(x => x.source === k).map(x => [like(x), x]).filter(x => x[0] >= 0.6).sort((a, b) => b[0] - a[0])[0]?.[1])).filter(Boolean);
  }
  // Con la comp abierta: de qué página es esta versión, el tier que le da y las versiones de las otras páginas
  function versionBar(c) {
    const bar = el('div', 'version-bar', '<span class="version-lbl">Version</span>');
    versionsOf(c).forEach(v => {
      const on = v === c;
      const b = el('button', 'site-pill' + (on ? ' on' : ''), `${esc(SITES[v.source].nombre)} <b class="vt" style="background:var(--t${v.tier})">${v.tier === 'X' ? v.situationalTier || 'X' : v.tier}</b>`);
      b.type = 'button'; b.setAttribute('aria-pressed', on);
      b.title = `${v.name} · Tier ${TIER_NAMES[v.tier]}`;
      if (!on) b.addEventListener('click', () => { tierTab = v.tier; if (site !== 'all') site = v.source; selectComp(v.id); });
      bar.appendChild(b);
    });
    const p = SITES[c.source];
    const a = el('a', 'version-link', `Open in ${esc(p.nombre)} ↗`);
    a.href = c.url || p.url; a.target = '_blank'; a.rel = 'noopener';
    bar.append(el('span', 'version-date', `${p.parche ? `patch ${esc(p.parche)} · ` : ''}updated ${siteDate(p)}`), a);
    return bar;
  }

  function renderHeader() {
    const h = $('#compHeader');
    h.innerHTML = '';
    const c = activeComp();
    if (!c) {
      h.innerHTML = `<div class="tierbadge" style="background:var(--line);color:var(--text)">–</div>
        <div style="flex:1"><b>Free board</b> <span class="style">— pick a comp from the list, or build one and tap “+” in My comps</span></div>`;
      return;
    }
    if (c.fixed) {
      // Tier list: fija, solo lectura
      const badge = el('div', 'tierbadge', c.tier); badge.style.background = `var(--t${c.tier})`;
      badge.title = 'Tier ' + TIER_NAMES[c.tier];
      const name = el('div', 'cname-fixed', esc(c.name)); name.title = c.name;
      const style = el('span', 'style', esc(c.style || ''));
      h.append(badge, name, style);
      if (c.dirty) {
        h.appendChild(el('span', 'dirty', 'Unsaved changes'));
        const undo = el('button', 'btn small ghost', 'Discard'); undo.title = 'Go back to the tier list version';
        undo.addEventListener('click', resetFixed);
        h.appendChild(undo);
      } else {
        h.appendChild(el('span', 'fixed-tag', 'Tier list · locked'));
      }
      const keep = el('button', 'btn small', 'Save to My comps'); keep.title = 'Copy this comp to My comps to edit it';
      keep.addEventListener('click', saveAsMine);
      h.appendChild(keep);
      if (SITES[c.source]) h.appendChild(versionBar(c));
      return;
    }
    // Mis comps: editable
    const badge = el('div', 'tierbadge mine', '★'); badge.title = 'My comps';
    const title = el('input', 'title'); title.value = c.name; title.title = 'Click to rename';
    title.addEventListener('change', () => { c.name = title.value.trim() || c.name; save(); renderTierlist(); });
    const style = el('input', 'style'); style.value = c.style || ''; style.placeholder = 'Style (Fast 8, Reroll…)';
    Object.assign(style.style, { background: 'transparent', border: '1px solid var(--line)', borderRadius: '6px', padding: '4px 6px', color: 'var(--muted)', width: '170px' });
    style.addEventListener('change', () => { c.style = style.value; save(); });
    const del = el('button', 'btn small danger', 'Delete'); del.title = 'Delete this comp from My comps';
    del.addEventListener('click', () => deleteComp(c.id));
    h.append(badge, title, style, del);
  }

  // ---------------- Utilidades ----------------
  function drag(e, data) { unpick(); e.dataTransfer.setData('application/json', JSON.stringify(data)); e.dataTransfer.effectAllowed = 'move'; hideTip(); }
  // Elegir y tocar: en el celular no se puede arrastrar, así que se elige algo (ítem o campeón
  // del tablero) y después se toca dónde va. Usa el mismo formato que arrastrar y soltar.
  function pick(data, msg) {
    picked = data; hideTip();
    $('#pickMsg').textContent = msg;
    $('#pickbar').classList.add('show');
    renderBoard(); renderItems();
  }
  function unpick() {
    if (!picked) return;
    picked = null;
    $('#pickbar').classList.remove('show');
    renderBoard(); renderItems();
  }
  // Mantener apretado (solo con el dedo): en iOS no existe el «clic derecho»
  let pressT = null, swallowClick = false;
  function longPress(node, fn) {
    if (!TOUCH) return;
    let x0 = 0, y0 = 0;
    const stop = () => { clearTimeout(pressT); pressT = null; };
    node.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      x0 = e.clientX; y0 = e.clientY; stop();
      pressT = setTimeout(() => { pressT = null; swallowClick = true; if (navigator.vibrate) navigator.vibrate(15); fn(); }, 450);
    });
    node.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
    node.addEventListener('pointerup', stop);
    node.addEventListener('pointercancel', stop);
  }
  // el toque que termina un «mantener apretado» no cuenta como clic
  document.addEventListener('pointerdown', () => { swallowClick = false; }, true);
  document.addEventListener('click', e => { if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  function dropTarget(node, onDrop, types) {
    // con algo elegido, tocar el destino hace lo mismo que soltarlo ahí
    node.addEventListener('click', e => {
      if (!picked || (types && !types.includes(picked.type)) || e.target.closest('input, .seg')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const data = picked; picked = null;
      $('#pickbar').classList.remove('show');
      onDrop(data);
      renderBoard(); renderItems();
    }, true);
    node.addEventListener('dragover', e => { e.preventDefault(); node.classList.add(node.classList.contains('tier-body') ? 'drop' : 'over'); });
    node.addEventListener('dragleave', () => node.classList.remove('over', 'drop'));
    node.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation();
      node.classList.remove('over', 'drop');
      let data; try { data = JSON.parse(e.dataTransfer.getData('application/json')); } catch { return; }
      if (types && !types.includes(data.type)) return;
      onDrop(data);
    });
  }
  const tip = $('#tooltip');
  let tipT, lastPointer = 'mouse';
  addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, true);
  addEventListener('scroll', () => { if (lastPointer !== 'mouse') hideTip(); }, true);
  function hoverTip(node, html) {
    node.addEventListener('mouseenter', () => {
      tip.innerHTML = html(); tip.style.display = 'block';
      if (lastPointer === 'mouse') return;
      // con el dedo no hay «mouse encima»: se muestra abajo de lo que se tocó y se va solo
      const r = node.getBoundingClientRect();
      tip.style.left = Math.max(8, Math.min(r.left, innerWidth - tip.offsetWidth - 8)) + 'px';
      tip.style.top = (r.bottom + 8 + tip.offsetHeight > innerHeight ? Math.max(8, r.top - tip.offsetHeight - 8) : r.bottom + 8) + 'px';
      clearTimeout(tipT); tipT = setTimeout(hideTip, 2500);
    });
    node.addEventListener('mousemove', e => {
      const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
      const y = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    node.addEventListener('mouseleave', hideTip);
  }
  function hideTip() { tip.style.display = 'none'; }
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }
  function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  // Links viejos para compartir (el tablero iba en el #hash): se siguen pudiendo abrir
  const unpack = arr => (Array.isArray(arr) ? arr : []).filter(a => Array.isArray(a) && champById[a[0]]).map(a => ({
    id: a[0], row: +a[1] || 0, col: +a[2] || 0, star: [1, 2, 3].includes(a[3]) ? a[3] : 1,
    items: (Array.isArray(a[4]) ? a[4] : []).filter(i => itemById[i]).slice(0, MAX_ITEMS),
  }));
  function decodeBoard(s) {
    try {
      const d = JSON.parse(decodeURIComponent(escape(atob(s))));
      if (Array.isArray(d)) return { early: [], late: unpack(d), stage: 'late' };
      return { early: unpack(d.e), late: unpack(d.l), stage: d.s === 'early' ? 'early' : 'late' };
    } catch { return null; }
  }

  function renderAll() {
    // el overlay de la app de escritorio (overlay.html) muestra la comp elegida acá; si se deselecciona, queda sin comp
    if (activeId !== overlayId) { overlayId = activeId; try { localStorage.setItem('tft-overlay-comp', activeId || ''); } catch { /* sin almacenamiento */ } }
    renderTabs(); renderHeader(); renderTierlist(); renderTraits(); renderBoard(); renderFill(); renderPool(); renderComponents(); renderAugments();
  }

  // ---------------- Inicio ----------------
  $('#setinfo').textContent = `Set ${D.set} · ${D.setName} · Patch ${D.patch} · ${D.champions.length} champions`;
  $('#champSearch').addEventListener('input', () => { renderCostFilter(); renderPool(); });
  $('#unlockFilter').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    unlockFilter = b.dataset.f;
    $('#unlockFilter').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
    renderPool();
  });
  $('#compSearch').addEventListener('input', renderTierlist);
  $('#btnClear').addEventListener('click', () => { activeId = null; freeBoards = { early: [], late: [] }; board = []; renderAll(); });
  $('#btnEditMode').addEventListener('click', e => {
    editMode = !editMode; e.target.classList.toggle('on', editMode);
    e.target.textContent = editMode ? 'Done' : 'Edit';
    if (editMode) toast('Tap × to delete a comp');
    renderTierlist();
  });
  document.querySelectorAll('#listTabs .tab').forEach(t => t.addEventListener('click', () => {
    listTab = t.dataset.list; renderTierlist();
  }));
  // Código para el Planificador de equipos de TFT: "02" + 10 lugares de 3 dígitos hexadecimales
  // (el team_planner_code de cada campeón, "000" = lugar vacío) + "TFTSet19".
  // Solo lleva campeones: TFT no guarda posiciones, estrellas ni ítems en este código.
  const PLANNER = window.TFT_PLANNER || {};
  function plannerCode(units) {
    const ids = [...new Set(units.map(u => u.id))];
    const ok = ids.filter(id => PLANNER[id]).slice(0, 10);
    const missing = ids.filter(id => !PLANNER[id]).map(id => champById[id]?.name || id);
    const slots = ok.map(id => PLANNER[id].toString(16).padStart(3, '0'));
    while (slots.length < 10) slots.push('000');
    return { code: '02' + slots.join('') + 'TFTSet' + D.set, count: ok.length, extra: Math.max(0, ids.length - missing.length - 10), missing };
  }
  $('#btnShare').addEventListener('click', () => {
    const { code, count, extra, missing } = plannerCode(board);
    if (!count) return toast('Put champions on the board to copy the code');
    let msg = 'Code copied: paste it into the TFT Team Planner';
    if (missing.length) msg = `Code copied without ${missing.join(', ')} (we don\'t have their in-game code)`;
    else if (extra) msg = 'Code copied with the first 10 champions (TFT doesn\'t allow more)';
    if (!navigator.clipboard) return prompt('Copy the code:', code);
    navigator.clipboard.writeText(code).then(() => toast(msg), () => prompt('Copy the code:', code));
  });

  // ---------------- Respaldo (exportar / importar) ----------------
  // Valida todo antes de tocar nada: situationalTier se renderiza con innerHTML, así que va en lista cerrada
  const okUnit = u => u && champById[u.id] && Number.isInteger(u.row) && u.row >= 0 && u.row < ROWS
    && Number.isInteger(u.col) && u.col >= 0 && u.col < COLS && [1, 2, 3].includes(u.star ?? 1)
    && Array.isArray(u.items) && u.items.every(i => itemById[i]);
  const okComp = c => c && typeof c.id === 'string' && typeof c.name === 'string' && TIERS.includes(c.tier)
    && [null, 'S', 'A', 'B', 'C'].includes(c.situationalTier ?? null)
    && Array.isArray(c.units) && c.units.every(okUnit) && (!c.early || (Array.isArray(c.early) && c.early.every(okUnit)));
  // Perfil de la app de Windows (js/perfil.js). En la página no existe y el respaldo queda como siempre.
  const PROFILE_STORE = 'tftb.perfil.v1'; // donde lo guardaba la 1.12: se lee una vez y pasa al archivo de la app
  const cleanProfile = p => {
    const t = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const o = { name: t(p?.name, 24), riot: t(p?.riot, 24), server: t(p?.server, 4), champ: champById[p?.champ] ? p.champ : '' };
    return Object.values(o).some(Boolean) ? { ...o, at: Number.isFinite(p.at) ? p.at : 0 } : null; // at: cuándo se guardó
  };
  const saveProfile = p => { // devuelve la hora en que quedó guardado, o 0 si no se pudo
    const at = Date.now();
    if (window.tftApp.saveProfile(JSON.stringify({ ...p, at }))) return at;
    toast('Could not save your profile'); return 0;
  };
  const loadProfile = () => {
    if (!window.tftApp) return null;
    try {
      const file = window.tftApp.profile();
      if (file !== null) return cleanProfile(JSON.parse(file));
      const old = cleanProfile(JSON.parse(localStorage.getItem(PROFILE_STORE)));
      if (old) old.at = saveProfile(old);
      return old;
    } catch { return null; }
  };
  if (window.tftApp) window.tftPerfil = { load: loadProfile, save: saveProfile, clean: cleanProfile, img: id => img.champ(id), comps: () => myComps };
  $('#btnExport').addEventListener('click', () => {
    const profile = loadProfile();
    if (!myComps.length && !profile) return toast('You have no comps in My comps to export');
    const blob = new Blob([JSON.stringify({ app: 'tft-builder', version: 2, exportedAt: new Date().toISOString(), comps: myComps.map(({ dirty, ...c }) => c), ...(profile && { profile }) }, null, 2)], { type: 'application/json' });
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tft-builder-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  const fileIn = $('#fileImport');
  $('#btnImport').addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    fileIn.value = '';
    if (!f) return;
    let data = null;
    try { data = JSON.parse(await f.text()); } catch { /* lo maneja el check de abajo */ }
    if (!Array.isArray(data?.comps) || !data.comps.every(okComp)) return alert('This file is not a valid TFT Builder backup. Nothing was changed.');
    // Los respaldos viejos traían también la tier list: solo se importan las composiciones propias
    const own = data.comps.filter(c => !fixedIds.has(c.id));
    const profile = window.tftApp ? cleanProfile(data.profile) : null;
    if (!own.length && profile) { // respaldo con perfil y sin comps: las comps de esta compu no se tocan
      if (!confirm('This backup has only a profile. Replace yours with it?')) return;
      saveProfile(profile);
      return location.reload();
    }
    if (!own.length) return alert('The backup has no comps of your own to import. Nothing was changed.');
    if (!confirm(`This replaces My comps${profile ? ' and your profile' : ''} with the ${own.length} ${profile ? `${own.length === 1 ? 'comp' : 'comps'} and the profile ` : ''}from the backup. Continue?`)) return;
    if (profile) saveProfile(profile);
    myComps = own; save();
    location.reload(); // recarga: vuelve a correr la migración de datos y reinicia el estado
  });

  const m = location.hash.match(/b=([^&]+)/);
  const shared = m && decodeBoard(m[1]);
  if (shared) { freeBoards = { early: shared.early, late: shared.late }; stage = shared.stage; board = clone(freeBoards[stage]); }

  document.querySelectorAll('#stageTabs .tab').forEach(t => t.addEventListener('click', () => setStage(t.dataset.stage)));
  setupPoolDrop();
  $('#pickCancel').addEventListener('click', unpick);
  addEventListener('keydown', e => { if (e.key === 'Escape') unpick(); });
  renderCostFilter();
  renderItems();
  renderAll();
  document.documentElement.classList.remove('cargando'); // ya está armada: se muestra de una vez
})();
