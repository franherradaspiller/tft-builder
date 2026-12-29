/* Overlay de la app de escritorio. Muestra una comp elegida por el jugador: tablero, ítems, rasgos y aumentos.
 * Solo información fija, disponible antes de la partida: no lee el juego ni sugiere nada según lo que pasa en él
 * (es lo que Riot permite en overlays de TFT: https://developer.riotgames.com/docs/tft). */
(() => {
  const D = window.TFT_DATA;
  const PAGES = window.TFT_COMPS && window.TFT_COMPS.comps.length ? window.TFT_COMPS : null;
  const SITES = (PAGES && PAGES.paginas) || {};
  const FIXED = PAGES ? PAGES.comps : window.TFT_DEFAULT_COMPS || [];
  const UNLOCKS = window.TFT_UNLOCKS || {};
  const AUGS = (window.TFT_AUGMENTS && window.TFT_AUGMENTS.augments) || {};
  const app = window.tftApp || null;             // puente con la app (desktop/preload.js); en un navegador no está
  const CDN = 'https://cdn.metatft.com/file/metatft/';
  const TIERS = ['S', 'A', 'B', 'C', 'X'];
  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  const champs = byId(D.champions), traits = byId(D.traits), items = byId([...D.items, ...D.components]);
  // Beach Pop viene sin escalones en los datos: mismo arreglo que en app.js
  if (traits.DA_OceanSong19 && !traits.DA_OceanSong19.steps.length)
    traits.DA_OceanSong19.steps = [{ min: 3, style: 1 }, { min: 5, style: 3 }, { min: 7, style: 4 }];
  const traitByName = Object.fromEntries(D.traits.map(t => [t.name.toLowerCase(), t.id]));
  const emblemTrait = i => (i && i.emblem ? traitByName[i.name.replace(/\s*Emblem$/i, '').toLowerCase()] : null);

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
  let stage = 'late', site = get('tft-overlay-pagina', 'all'), listOpen = false, mini = false;
  const find = id => mine().find(c => c.id === id) || FIXED.find(c => c.id === id) || null;

  // Lo que el jugador ya consiguió, marcado a mano con un clic (campeones e ítems). No sale del juego.
  let got = new Set();
  try { got = new Set(JSON.parse(get('tft-overlay-tengo', '[]'))); } catch { /* arranca vacío */ }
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

  function choose(id) { if (id !== compId) { got.clear(); saveGot(); } compId = id; set('tft-overlay-comp', id); stage = 'late'; listOpen = false; render(); }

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

  function row(box, label, kids) { box.replaceChildren(...(kids.length ? [el('small', '', label), el('div', '', ...kids)] : [])); }

  // Ítems de los carries y tanques principales, sin repetir, con sus componentes
  function renderItems(c, units) {
    const base = c.key || (c.from && FIXED.find(x => x.id === c.from)?.key);
    const main = base ? [...base.carries, ...base.tanks] : [];
    const order = [...units].sort((a, b) => (main.includes(b.id) - main.includes(a.id)) || (b.items || []).length - (a.items || []).length);
    const ids = [...new Set(order.flatMap(u => u.items || []))].filter(i => items[i]).slice(0, 8);
    row($('ovItems'), 'Items', ids.map(id => {
      const d = el('div', 'item', itemPic(id), (items[id].from || []).length ? el('span', '', ...items[id].from.map(itemPic)) : null);
      return tickable(d, id, items[id].name);
    }));
  }

  function renderTraits(units) {
    const n = {}, seen = new Set();
    units.forEach(u => {
      const own = champs[u.id].traits;
      if (!seen.has(u.id)) { seen.add(u.id); own.forEach(t => (n[t] = (n[t] || 0) + 1)); }
      (u.items || []).forEach(i => { const t = emblemTrait(items[i]); if (t && !own.includes(t)) n[t] = (n[t] || 0) + 1; });
    });
    const on = Object.entries(n).filter(([id, k]) => traits[id] && !traits[id].unique && traits[id].steps.some(s => k >= s.min)).sort((a, b) => b[1] - a[1]);
    row($('ovTraits'), 'Traits', on.map(([id, k]) => el('div', 'trait', pic(`img/traits/${id.replace(/[^\w-]/g, '_')}.svg`, traits[id].name), `${k} ${traits[id].name}`)));
  }

  function render() {
    const c = find(compId);
    if (!c) listOpen = true;
    $('ovName').replaceChildren(...(c ? [el('span', 'tier', c.tier || '–'), el('span', '', c.name)] : [el('span', '', 'Choose a comp')]));
    $('ovName').setAttribute('aria-expanded', String(listOpen));
    $('ovList').hidden = mini || !listOpen;
    $('ovBody').hidden = mini || listOpen || !c;
    if (listOpen) renderList();
    if (c) {
      if (!unitsOf(c, stage).length) stage = stage === 'late' ? 'early' : 'late';
      const units = unitsOf(c, stage);
      tabs($('ovStages'), [['early', 'Early'], ['late', 'Late']], stage, s => { stage = s; render(); });
      [...$('ovStages').children].forEach((b, i) => { b.disabled = !unitsOf(c, i ? 'late' : 'early').length; });
      renderBoard(units);
      renderItems(c, units);
      renderTraits(units);
      const ch = [...new Set(units.map(u => u.id))];
      const reset = el('button', 'ov-reset', 'New game'); reset.title = 'Clear all the marks'; reset.disabled = !got.size;
      reset.onclick = () => { got.clear(); saveGot(); render(); };
      $('ovGot').replaceChildren(el('span', '', `${ch.filter(i => got.has(i)).length}/${ch.length} champions`), el('small', '', 'Click what you already have'), reset);
      row($('ovAugs'), 'Augments', (c.augments || []).filter(a => AUGS[a]).slice(0, 8).map(a =>
        el('div', 'aug', pic(`img/augments/${a.replace(/[^\w-]/g, '_')}.svg`, AUGS[a].name, `${CDN}augments/${encodeURIComponent(AUGS[a].img)}.png`))));
      $('ovUnlocks').replaceChildren(...units.filter((u, i) => UNLOCKS[u.id] && units.findIndex(x => x.id === u.id) === i)
        .map(u => el('div', '', el('b', '', champs[u.id].name + ': '), UNLOCKS[u.id].join(' or '))));
    }
    fit();
  }

  // La ventana de la app sigue el tamaño del contenido
  let zoom = Math.min(1.6, Math.max(.7, +get('tft-overlay-zoom', '1') || 1));
  function fit() {
    document.body.style.zoom = zoom;
    if (!app) return;
    const r = $('ov').getBoundingClientRect();
    app.size(Math.ceil(380 * zoom) + 1, Math.ceil(r.height) + 1);
  }
  function resize(d) { zoom = Math.min(1.6, Math.max(.7, Math.round((zoom + d) * 10) / 10)); set('tft-overlay-zoom', zoom); fit(); }

  $('ovName').onclick = () => { if (mini) mini = false; else listOpen = !listOpen; render(); };
  $('ovMini').onclick = () => { mini = !mini; render(); };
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
  addEventListener('storage', e => {
    if (e.key === 'tft-overlay-comp' && e.newValue && e.newValue !== compId) { got.clear(); saveGot(); compId = e.newValue; stage = 'late'; listOpen = false; }
    if (e.key === 'tft-overlay-comp' || e.key === 'tftb.set19.mine.v1') render();
  });
  paint();
  render();
  new ResizeObserver(fit).observe($('ov'));
})();
