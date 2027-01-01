/* Overlay de la app de escritorio. Muestra una comp elegida por el jugador en dos ventanas: el tablero (con los botones)
 * y, con ?p=items, los ítems de los campeones principales. Se ponen de acuerdo por localStorage.
 * Solo información fija, disponible antes de la partida: no lee el juego ni sugiere nada según lo que pasa en él
 * (es lo que Riot permite en overlays de TFT: https://developer.riotgames.com/docs/tft). */
(() => {
  const D = window.TFT_DATA;
  const PAGES = window.TFT_COMPS && window.TFT_COMPS.comps.length ? window.TFT_COMPS : null;
  const SITES = (PAGES && PAGES.paginas) || {};
  const FIXED = PAGES ? PAGES.comps : window.TFT_DEFAULT_COMPS || [];
  const ITEMS = new URLSearchParams(location.search).get('p') === 'items';
  const app = window.tftApp || null;             // puente con la app (desktop/preload.js); en un navegador no está
  const CDN = 'https://cdn.metatft.com/file/metatft/';
  const TIERS = ['S', 'A', 'B', 'C', 'X'];
  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  const champs = byId(D.champions), items = byId([...D.items, ...D.components]);

  const $ = s => document.getElementById(s);
  const get = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
  // Todo el texto entra con textContent: los nombres de «My comps» los escribe el usuario
  function el(tag, cls, ...kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids.filter(k => k != null));
    return e;
  }
  function pic(src, name, alt2) {
    const i = el('img'); i.alt = name || ''; i.title = name || ''; i.draggable = false;
    i.onerror = () => { if (alt2) { i.src = alt2; alt2 = null; } else i.style.visibility = 'hidden'; };
    i.src = src;
    return i;
  }
  const champPic = id => pic(`${CDN}champions/${id.toLowerCase()}.png`, champs[id]?.name);
  function namedPic(id) { // sin foto (sin internet): el nombre
    const p = champPic(id); p.onerror = () => p.replaceWith(el('span', '', champs[id].name)); return p;
  }
  const itemPic = id => pic(`${CDN}items/${id.toLowerCase()}.png`, items[id]?.name);

  const mine = () => { try { const m = JSON.parse(localStorage.getItem('tftb.set19.mine.v1')); return Array.isArray(m) ? m : []; } catch { return []; } };
  const unitsOf = (c, s) => ((c && (s === 'early' ? c.early : c.units)) || []).filter(u => champs[u.id]);
  // La app arranca sin comp: la de la vez pasada no se recuerda
  if (app) { set('tft-overlay-comp', ''); set('tft-overlay-tengo', '[]'); }
  let compId = get('tft-overlay-comp', '');
  let stage = get('tft-overlay-etapa', 'late'), site = get('tft-overlay-pagina', 'all'), listOpen = false;
  if (!ITEMS) set('tft-overlay-mini', '');
  let mini = !!get('tft-overlay-mini', '');
  const setStage = s => { stage = s; set('tft-overlay-etapa', s); };
  const setMini = on => { mini = on; set('tft-overlay-mini', on ? '1' : ''); };
  const find = id => mine().find(c => c.id === id) || FIXED.find(c => c.id === id) || null;

  // ---- Animaciones (las eligió Juan). Cortas, solo al tocar algo: en reposo el overlay no gasta nada.
  const OUT = 'cubic-bezier(.2,.8,.2,1)', SPRING = 'cubic-bezier(.34,1.7,.5,1)', IN = 'cubic-bezier(.6,0,.8,.3)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = !app;            // en la app, la ventana avisa cuándo se ve
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  // Siempre termina, aunque la ventana esté escondida y el navegador no avance la animación
  function anim(node, frames, ms, opts = {}) {
    if (!node || !shown || calm.matches) return Promise.resolve();
    const a = node.animate(frames, { duration: ms, easing: OUT, fill: 'backwards', ...opts });
    return Promise.race([a.finished.catch(() => {}), wait(ms + (opts.delay || 0) + 150)]);
  }
  const all = q => [...$('ov').querySelectorAll(q)];
  const glow = (ms = 500) => anim($('ov'), [{ boxShadow: 'inset 0 0 0 2px #c084fc, inset 0 0 18px #c084fc' }, { boxShadow: 'inset 0 0 0 0 transparent, inset 0 0 0 transparent' }], ms);
  // adornos que se van solos: anillo hexagonal y línea de luz
  function flash(cls, css, frames, ms, easing = OUT) {
    if (!shown || calm.matches) return;
    const n = el('div', cls); n.style.cssText = css; $('ov').append(n);
    anim(n, frames, ms, { easing, fill: 'both' }).then(() => n.remove());
  }
  function ring(node) {
    const r = node.getBoundingClientRect(), o = $('ov').getBoundingClientRect(), w = Math.min(r.width / zoom, 60);
    flash('ov-ring', `left:${(r.left + r.width / 2 - o.left) / zoom - w / 2}px;top:${(r.top + r.height / 2 - o.top) / zoom - w * .56}px;width:${w}px;height:${w * 1.12}px`,
      [{ transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], 420);
  }
  const scan = () => flash('ov-scan', '', [{ top: 0 }, { top: '100%' }], 380, 'linear');
  const popIn = () => {
    all('.cell.tick').forEach((n, i) => anim(n, [{ transform: 'translateY(-16px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: i * 45, easing: SPRING }));
    all('.key .tick').forEach((n, i) => anim(n, [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: i * 25, easing: SPRING }));
  };
  const sweepRows = () => all('.ov-comps button').slice(0, 9).forEach((n, i) => anim(n,
    [{ clipPath: 'inset(0 100% 0 0)', background: '#c084fc', filter: 'brightness(1.8)' }, { clipPath: 'inset(0)', background: 'transparent', filter: 'none' }], 320, { delay: i * 35 }));
  const dropRows = () => all('.ov-comps button').slice(0, 9).forEach((n, i) => anim(n,
    [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { delay: i * 35, easing: SPRING }));
  // Marcas recién puestas: se dibuja el tilde y sale un hexágono; en un ítem, antes se juntan los componentes
  function drawMarks(before) {
    all('.tick.got').filter(n => !before.has(n.dataset.id)).forEach(n => {
      const line = n.querySelector('.ck path'), parts = n.matches('.item') ? [...n.querySelectorAll('span > img')] : [], late = parts.length ? 330 : 50;
      if (parts.length) {
        const to = n.querySelector('img').getBoundingClientRect();
        parts.forEach(x => {
          const r = x.getBoundingClientRect(), dx = `translateX(${(to.left + to.width / 2 - r.left - r.width / 2) / zoom}px)`;
          anim(x, [{ transform: 'none' }, { transform: dx + ' scale(1.2)', offset: .7 }, { transform: dx + ' scale(.2)', opacity: 0 }], 380, { easing: 'ease-in' });
        });
      }
      anim(line, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 260, { delay: late });
      wait(shown ? late : 0).then(() => n.isConnected && ring(n));
    });
  }

  // Lo que el jugador ya consiguió, marcado a mano con un clic (campeones e ítems). No sale del juego.
  let got;
  const loadGot = () => { try { got = new Set(JSON.parse(get('tft-overlay-tengo', '[]'))); } catch { got = new Set(); } };
  loadGot();
  const saveGot = () => set('tft-overlay-tengo', JSON.stringify([...got]));
  function check() {
    const b = el('div', 'ck'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 13l5 5L19 7"/></svg>';
    return b;
  }
  function tickable(node, id, name) {
    const on = got.has(id);
    node.classList.add('tick'); node.classList.toggle('got', on); node.dataset.id = id;
    if (on) node.append(check());
    node.tabIndex = 0; node.setAttribute('role', 'checkbox'); node.setAttribute('aria-checked', String(on)); node.setAttribute('aria-label', name);
    node.title = name + (on ? ' — got it (click to undo)' : ' — click when you get it');
    const flip = () => { const before = new Set(got); if (on) got.delete(id); else got.add(id); saveGot(); render(); drawMarks(before); };
    node.onclick = flip;
    node.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
    return node;
  }

  function choose(id) { if (id !== compId) { got.clear(); saveGot(); } compId = id; set('tft-overlay-comp', id); setStage('late'); closeList(popIn); }

  function tabs(box, list, active, onPick) {
    const old = box.querySelector('.pill'), from = old && { left: old.style.left, width: old.style.width }, pill = el('span', 'pill');
    box.replaceChildren(pill, ...list.map(([k, name]) => {
      const b = el('button', '', name); b.setAttribute('aria-pressed', String(k === active)); b.onclick = () => { if (k !== active) onPick(k); }; return b;
    }));
    const on = box.querySelector('[aria-pressed="true"]');
    if (!on || !on.offsetWidth) return;
    const to = { left: on.offsetLeft + 'px', width: on.offsetWidth + 'px' };
    Object.assign(pill.style, to);
    if (from && from.width && from.left !== to.left) anim(pill, [from, to], 380, { easing: SPRING });
  }

  function renderList() {
    const own = mine();
    const opts = [['all', 'All'], ...Object.entries(SITES).map(([k, s]) => [k, s.nombre]), ['mine', 'My comps']];
    if (!opts.some(o => o[0] === site)) site = 'all';
    tabs($('ovSites'), opts, site, k => { site = k; set('tft-overlay-pagina', k); render(); dropRows(); });
    const list = site === 'mine' ? own : FIXED.filter(c => site === 'all' || c.source === site);
    const rows = [...list].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)).map(c => {
      const us = unitsOf(c, 'late').length ? unitsOf(c, 'late') : unitsOf(c, 'early');
      const carry = us.find(u => u.id === c.carry) || [...us].sort((a, b) => (b.items || []).length - (a.items || []).length)[0];
      const b = el('button', '', el('span', 'tier', c.tier || '–'), carry && champPic(carry.id), el('b', '', c.name),
        site === 'all' && SITES[c.source] ? el('small', '', SITES[c.source].nombre) : null);
      if (c.id === compId) b.setAttribute('aria-current', 'true');
      b.onclick = () => choose(c.id);
      return b;
    });
    $('ovComps').replaceChildren(...(rows.length ? rows : [el('div', 'empty', site === 'mine' ? 'You have no comps of your own yet. Make them in the builder.' : 'No comps here.')]));
  }

  function renderBoard(units) {
    $('ovBoard').replaceChildren(...[0, 1, 2, 3].map(r => el('div', 'brow' + (r % 2 ? ' odd' : ''), ...[0, 1, 2, 3, 4, 5, 6].map(col => {
      const u = units.find(x => x.row === r && x.col === col);
      const inner = el('i'), hex = el('div', 'hexi' + (u ? ' cost-' + champs[u.id].cost : ''), inner), cell = el('div', 'cell', hex);
      if (!u) return cell;
      inner.append(namedPic(u.id));
      tickable(cell, u.id, champs[u.id].name);
      if (u.star > 1) cell.append(el('div', 'stars', '★'.repeat(Math.min(3, u.star))));
      cell.append(el('div', 'its', ...(u.items || []).slice(0, 3).map(itemPic)));
      return cell;
    }))));
  }

  // Los carries y tanques principales (hasta tres), cada uno con sus ítems y los componentes
  function renderKeys(c, units) {
    const base = c.key || (c.from && FIXED.find(x => x.id === c.from)?.key);
    const main = base ? [...base.carries, ...base.tanks] : [];
    const pos = u => (main.includes(u.id) ? main.indexOf(u.id) : main.length);
    const order = units.filter((u, i) => (u.items || []).some(x => items[x]) && units.findIndex(x => x.id === u.id && (x.items || []).length) === i)
      .sort((a, b) => pos(a) - pos(b) || b.items.length - a.items.length).slice(0, 3);
    $('ovKeys').replaceChildren(...order.map(u => el('div', 'key',
      tickable(el('div', 'key-ch', el('div', 'foto cost-' + champs[u.id].cost, namedPic(u.id))), u.id, champs[u.id].name),
      ...u.items.filter(i => items[i]).slice(0, 3).map((i, n) => tickable(
        el('div', 'item', itemPic(i), (items[i].from || []).length ? el('span', '', ...items[i].from.map(itemPic)) : null),
        `${u.id}:${n}:${i}`, `${items[i].name} (${champs[u.id].name})`)))));
    return order.length;
  }

  let playing = !app;          // la partida la inicia y la termina el jugador con un botón
  let tools = false;           // los botones de tamaño, transparencia y borrar marcas, guardados atrás de «⋯»
  let empty = false, turn = 0; // la ventana de los ítems se esconde si no hay nada que mostrar
  function render() {
    turn++;
    const c = find(compId);
    const st = c && !unitsOf(c, stage).length ? (stage === 'late' ? 'early' : 'late') : stage;
    const units = unitsOf(c, st);
    if (ITEMS) {
      $('ovKeys').hidden = false; $('ovBody').hidden = true;
      empty = !(c && renderKeys(c, units)) || mini || !playing;
      return fit();
    }
    $('ov').classList.toggle('idle', !playing); $('ovStart').hidden = playing; $('ovHead').hidden = !playing;
    $('ovName').replaceChildren(...(c ? [el('span', 'tier', c.tier || '–'), el('span', '', c.name)] : [el('span', '', 'Choose a comp')]), el('i', '', '▾'));
    $('ovName').setAttribute('aria-expanded', String(listOpen));
    $('ovList').hidden = mini || !listOpen || !playing;
    $('ovBody').hidden = mini || listOpen || !c || !playing;
    $('ovBigger').disabled = readScale() >= 1; $('ovSmaller').disabled = readScale() <= .6;
    $('ovTools').hidden = !tools; $('ovMore').setAttribute('aria-expanded', String(tools));
    $('ovNow').hidden = tools || mini || listOpen || !c;
    if (listOpen) renderList();
    if (c) {
      tabs($('ovStages'), [['early', 'Early'], ['late', 'Late']], st, s => { setStage(s); render(); popIn(); });
      [...$('ovStages').querySelectorAll('button')].forEach((b, i) => { b.disabled = !unitsOf(c, i ? 'late' : 'early').length; });
      renderBoard(units);
      const ch = [...new Set(units.map(u => u.id))];
      $('ovGot').textContent = `${ch.filter(i => got.has(i)).length}/${ch.length}`;
    }
    fit();
  }

  // Las marcas se apagan y después se redibuja, salvo que mientras tanto haya cambiado otra cosa
  function fadeMarks() {
    const t = turn;
    Promise.all(all('.ck').map(n => anim(n, [{ opacity: 1 }, { opacity: 0 }], 220, { fill: 'both' }))).then(() => { if (t === turn) render(); });
  }

  // La ventana de la app sigue el tamaño del contenido. El tamaño va exacto con la pantalla, como la interfaz de TFT:
  // de ahí solo se puede achicar, porque más grande taparía el juego.
  const SCREEN = app ? Math.min(screen.width / 1920, screen.height / 1080) : 1;
  const readScale = () => Math.min(1, Math.max(.6, +get('tft-overlay-escala', '') || 1));
  const readZoom = () => SCREEN * readScale();
  let zoom = readZoom(), holds = 0, sent = [0, 0];
  function fit(room = 0) {
    document.body.style.zoom = zoom;
    if (!app) return;
    if (empty) { sent = [0, 0]; return app.size(0, 0); }
    // medidas sin contar las transformaciones de las animaciones
    let w = Math.ceil($('ov').offsetWidth * zoom) + 1, h = Math.ceil($('ov').offsetHeight * zoom) + 1 + room;
    if (holds) { w = Math.max(w, sent[0]); h = Math.max(h, sent[1]); } // durante una animación la ventana no se achica
    if (w === sent[0] && h === sent[1]) return;
    sent = [w, h]; app.size(w, h);
  }
  // Deja lugar en la ventana mientras corre la animación y al final la ajusta
  async function hold(run, room) {
    holds++; fit(room);
    try { await run(); } finally { holds--; fit(); }
  }
  // Cambia el contenido y el alto va de uno al otro
  function grow(change) {
    return hold(() => {
      const a = $('ov').offsetHeight; change(); const b = $('ov').offsetHeight;
      fit();
      return anim($('ov'), [{ height: a + 'px' }, { height: b + 'px' }], 220);
    });
  }
  const turnArrow = on => { const a = $('ovName').lastElementChild; anim(a, [{ transform: `rotate(${on ? 0 : 180}deg)` }, { transform: `rotate(${on ? 180 : 0}deg)` }], 200); };
  function openList() { listOpen = true; grow(render); turnArrow(true); sweepRows(); }
  async function closeList(then) {
    const was = listOpen; listOpen = false;
    if (was && !$('ovList').hidden) await anim($('ovList'), [{ opacity: 1 }, { opacity: 0 }], 110, { easing: IN });
    if (listOpen) return; // la volvieron a abrir
    grow(render); if (was) turnArrow(false);
    if (then) then(); else anim($('ovBody'), [{ opacity: 0 }, { opacity: 1 }], 160);
  }
  async function toggleMini(on) {
    setMini(on);
    const hexes = () => all('.cell').map(n => [n, [...n.parentNode.children].indexOf(n)]);
    if (on && !$('ovBody').hidden) await Promise.all(hexes().map(([n, c]) => anim(n, [{ transform: 'none', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 180, { delay: (6 - c) * 35, fill: 'both' })));
    if (mini !== on) return;
    grow(render); glow();
    if (!on) hexes().forEach(([n, c]) => anim(n, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, { delay: c * 35 }));
  }
  function resized(old) {
    hold(() => { document.body.style.zoom = zoom; fit(); glow(); return anim($('ov'), [{ scale: old / zoom }, { scale: 1 }], 200); });
  }
  function resize(d) {
    const old = zoom, to = Math.min(1, Math.max(.6, Math.round((readScale() + d) * 10) / 10));
    if (to === readScale()) return;
    set('tft-overlay-escala', to); zoom = readZoom(); resized(old); render();
  }

  $('ovName').onclick = () => { if (mini) toggleMini(false); else if (listOpen) closeList(); else openList(); };
  $('ovMore').onclick = () => { tools = !tools; render(); anim($(tools ? 'ovTools' : 'ovNow'), [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { easing: SPRING }); };
  $('ovReset').onclick = () => { if (!got.size) return; got.clear(); saveGot(); fadeMarks(); };
  $('ovMini').onclick = () => toggleMini(!mini);
  $('ovSmaller').onclick = () => resize(-.1);
  $('ovBigger').onclick = () => resize(.1);
  $('ov').addEventListener('pointerdown', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled) anim(b, [{ transform: 'none' }, { transform: 'scale(.8)', offset: .35 }, { transform: 'none' }], 300, { easing: SPRING });
  });
  const OPS = [1, .8, .6, .4];
  let op = +get('tft-overlay-opacidad', '1') || 1;
  const paint = () => { $('ov').style.opacity = op; };
  const fade = to => { const old = op; op = to; paint(); scan(); anim($('ov'), [{ opacity: old }, { opacity: op }], 380); };
  $('ovOpacity').onclick = () => { const to = OPS[(OPS.indexOf(op) + 1) % OPS.length]; set('tft-overlay-opacidad', to); fade(to); };
  if (app) {
    $('ovLock').onclick = () => app.lock();
    $('ovClose').onclick = $('ovGo').onclick = () => app.match();
    app.onMatch(async on => {
      if (on === playing) return;
      playing = on;
      if (on && !ITEMS) { got.clear(); saveGot(); setMini(false); listOpen = !find(compId); } // partida nueva: sin marcas; sin comp, se elige ahí
      if (ITEMS) { if (on) { loadGot(); mini = false; } return render(); }
      grow(render); if (on) popIn();
    });
    app.onLock(on => {
      if (on === $('ov').classList.contains('locked')) return;
      $('ov').classList.toggle('locked', on); // los botones se funden por CSS
      const up = { transform: 'translateY(-4px)' }, down = { transform: 'none' };
      anim($('ovLock').querySelector('path'), on ? [up, down] : [down, up, down], 240);
    });
    // De qué borde cuelga la ventana, para que al crecer el contenido quede quieto en la pantalla
    app.onAnchor((right, bottom) => { document.body.classList.toggle('a-right', right); document.body.classList.toggle('a-bottom', bottom); });
    // Aparecer y esconderse: toma impulso y se hunde. La ventana se esconde de verdad cuando termina.
    $('ov').style.visibility = 'hidden';
    const sunk = { transform: 'translateY(140px) scale(.85)', opacity: 0 };
    let last = false;
    app.onVisible(async on => {
      last = on;
      const o = $('ov'), run = frames => hold(() => anim(o, frames, 400, { easing: on ? SPRING : 'ease-in-out', fill: on ? 'backwards' : 'both' }), 30);
      if (on) { shown = true; o.getAnimations().forEach(a => a.cancel()); o.style.visibility = ''; return run([sunk, { transform: 'none', opacity: op }]); }
      await run([{ transform: 'none', opacity: op }, { transform: 'translateY(-14px)', opacity: op, offset: .35 }, sunk]);
      if (!last) { shown = false; o.style.visibility = 'hidden'; }
    });
  } else { $('ovLock').hidden = true; $('ovClose').hidden = true; }

  // El builder (otra ventana) avisa por localStorage: comp elegida o cambios en «My comps»
  // y las dos ventanas del overlay se avisan igual marcas, etapa, tamaño y transparencia.
  addEventListener('storage', async e => {
    const k = e.key || '';
    if (k === 'tft-overlay-comp') {
      const id = e.newValue || '';
      if (id === compId) return;
      got.clear(); saveGot(); compId = id; setStage('late');
      if (listOpen) return closeList(popIn);
      render(); popIn();
    } else if (k === 'tft-overlay-tengo') {
      const before = got; loadGot();
      if (before.size && !got.size) return fadeMarks();
      render(); drawMarks(before);
    } else if (k === 'tft-overlay-etapa') {
      if ((e.newValue || 'late') === stage) return;
      stage = e.newValue || 'late'; render(); popIn();
    } else if (k === 'tft-overlay-mini') {
      mini = !!e.newValue;
      if (mini) await anim($('ov'), [{ opacity: op, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }], 140);
      render();
    } else if (k === 'tft-overlay-escala') { const old = zoom; zoom = readZoom(); if (zoom !== old) resized(old); }
    else if (k === 'tft-overlay-opacidad') fade(+e.newValue || 1);
    else if (k === 'tftb.set19.mine.v1') render();
  });
  if (ITEMS) $('ov').classList.add('items');
  paint();
  render();
  new ResizeObserver(() => fit()).observe($('ov'));
})();
