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
  const itemPic = id => pic(`${CDN}items/${id.toLowerCase()}.png`, items[id]?.name);

  const mine = () => { try { const m = JSON.parse(localStorage.getItem('tftb.set19.mine.v1')); return Array.isArray(m) ? m : []; } catch { return []; } };
  const unitsOf = (c, s) => ((c && (s === 'early' ? c.early : c.units)) || []).filter(u => champs[u.id]);
  let compId = get('tft-overlay-comp', '');
  let stage = get('tft-overlay-etapa', 'late'), site = get('tft-overlay-pagina', 'all'), listOpen = false;
  if (!ITEMS) set('tft-overlay-mini', '');
  let mini = !!get('tft-overlay-mini', '');
  const setStage = s => { stage = s; set('tft-overlay-etapa', s); };
  const setMini = on => { mini = on; set('tft-overlay-mini', on ? '1' : ''); };
  const find = id => mine().find(c => c.id === id) || FIXED.find(c => c.id === id) || null;

  // Lo que el jugador ya consiguió, marcado a mano con un clic (campeones e ítems). No sale del juego.
  let got;
  const loadGot = () => { try { got = new Set(JSON.parse(get('tft-overlay-tengo', '[]'))); } catch { got = new Set(); } };
  loadGot();
  const saveGot = () => set('tft-overlay-tengo', JSON.stringify([...got]));
  function tickable(node, id, name) {
    const on = got.has(id);
    node.classList.add('tick'); node.classList.toggle('got', on);
    node.tabIndex = 0; node.setAttribute('role', 'checkbox'); node.setAttribute('aria-checked', String(on)); node.setAttribute('aria-label', name);
    node.title = name + (on ? ' — got it (click to undo)' : ' — click when you get it');
    const flip = () => { if (on) got.delete(id); else got.add(id); saveGot(); render(); };
    node.onclick = flip;
    node.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
    return node;
  }

  function choose(id) { if (id !== compId) { got.clear(); saveGot(); } compId = id; set('tft-overlay-comp', id); setStage('late'); listOpen = false; render(); }

  function tabs(box, list, active, onPick) {
    box.replaceChildren(...list.map(([k, name]) => {
      const b = el('button', '', name); b.setAttribute('aria-pressed', String(k === active)); b.onclick = () => onPick(k); return b;
    }));
  }

  function renderList() {
    const own = mine();
    const opts = [['all', 'All'], ...Object.entries(SITES).map(([k, s]) => [k, s.nombre]), ['mine', 'My comps']];
    if (!opts.some(o => o[0] === site)) site = 'all';
    tabs($('ovSites'), opts, site, k => { site = k; set('tft-overlay-pagina', k); render(); });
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
      const foto = champPic(u.id);
      foto.onerror = () => foto.replaceWith(el('span', '', champs[u.id].name)); // sin foto (sin internet): el nombre
      inner.append(foto);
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
      tickable(el('div', 'key-ch', el('div', 'foto cost-' + champs[u.id].cost, champPic(u.id)), el('b', '', champs[u.id].name)), u.id, champs[u.id].name),
      ...u.items.filter(i => items[i]).slice(0, 3).map((i, n) => tickable(
        el('div', 'item', itemPic(i), (items[i].from || []).length ? el('span', '', ...items[i].from.map(itemPic)) : null),
        `${u.id}:${n}:${i}`, `${items[i].name} (${champs[u.id].name})`)))));
    return order.length;
  }

  let empty = false; // la ventana de los ítems se esconde si no hay nada que mostrar
  function render() {
    const c = find(compId);
    const st = c && !unitsOf(c, stage).length ? (stage === 'late' ? 'early' : 'late') : stage;
    const units = unitsOf(c, st);
    if (ITEMS) {
      $('ovKeys').hidden = false; $('ovBody').hidden = true;
      empty = !(c && renderKeys(c, units)) || mini;
      return fit();
    }
    if (!c) listOpen = true;
    $('ovName').replaceChildren(...(c ? [el('span', 'tier', c.tier || '–'), el('span', '', c.name)] : [el('span', '', 'Choose a comp')]));
    $('ovName').setAttribute('aria-expanded', String(listOpen));
    $('ovList').hidden = mini || !listOpen;
    $('ovBody').hidden = mini || listOpen || !c;
    if (listOpen) renderList();
    if (c) {
      tabs($('ovStages'), [['early', 'Early'], ['late', 'Late']], st, s => { setStage(s); render(); });
      [...$('ovStages').children].forEach((b, i) => { b.disabled = !unitsOf(c, i ? 'late' : 'early').length; });
      renderBoard(units);
      const ch = [...new Set(units.map(u => u.id))];
      const reset = el('button', 'ov-reset', 'New game'); reset.title = 'Clear all the marks'; reset.disabled = !got.size;
      reset.onclick = () => { got.clear(); saveGot(); render(); };
      const n = el('span', '', `${ch.filter(i => got.has(i)).length}/${ch.length} champions`); n.title = 'Click what you already have';
      $('ovGot').replaceChildren(n, reset);
    }
    fit();
  }

  // La ventana de la app sigue el tamaño del contenido
  // De entrada, el tamaño va con la pantalla, como la interfaz de TFT
  const readZoom = () => Math.min(1.6, Math.max(.7, +get('tft-overlay-zoom', '') || Math.round(screen.width / 192) / 10));
  let zoom = readZoom();
  function fit() {
    document.body.style.zoom = zoom;
    if (!app) return;
    if (empty) return app.size(0, 0);
    const r = $('ov').getBoundingClientRect();
    app.size(Math.ceil(r.width) + 1, Math.ceil(r.height) + 1);
  }
  function resize(d) { zoom = Math.min(1.6, Math.max(.7, Math.round((zoom + d) * 10) / 10)); set('tft-overlay-zoom', zoom); fit(); }

  $('ovName').onclick = () => { if (mini) setMini(false); else listOpen = !listOpen; render(); };
  $('ovMini').onclick = () => { setMini(!mini); render(); };
  $('ovSmaller').onclick = () => resize(-.1);
  $('ovBigger').onclick = () => resize(.1);
  const OPS = [1, .8, .6, .4];
  let op = +get('tft-overlay-opacidad', '1') || 1;
  const paint = () => { $('ov').style.opacity = op; };
  $('ovOpacity').onclick = () => { op = OPS[(OPS.indexOf(op) + 1) % OPS.length]; set('tft-overlay-opacidad', op); paint(); };
  if (app) {
    $('ovLock').onclick = () => app.lock();
    $('ovClose').onclick = () => app.hide();
    app.onLock(on => { $('ov').classList.toggle('locked', on); });
  } else { $('ovLock').hidden = true; $('ovClose').hidden = true; }

  // El builder (otra ventana) avisa por localStorage: comp elegida o cambios en «My comps»
  // y las dos ventanas del overlay se avisan igual marcas, etapa, tamaño y transparencia.
  addEventListener('storage', e => {
    const k = e.key || '';
    if (k === 'tft-overlay-comp' && e.newValue && e.newValue !== compId) { got.clear(); saveGot(); compId = e.newValue; setStage('late'); listOpen = false; }
    else if (k === 'tft-overlay-tengo') loadGot();
    else if (k === 'tft-overlay-etapa') stage = e.newValue || 'late';
    else if (k === 'tft-overlay-mini') mini = !!e.newValue;
    else if (k === 'tft-overlay-zoom') zoom = readZoom();
    else if (k === 'tft-overlay-opacidad') { op = +e.newValue || 1; return paint(); }
    else if (k !== 'tftb.set19.mine.v1') return;
    render();
  });
  if (ITEMS) $('ov').classList.add('items');
  paint();
  render();
  new ResizeObserver(fit).observe($('ov'));
})();
