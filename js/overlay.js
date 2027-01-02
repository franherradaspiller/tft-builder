/* Overlay de la app de escritorio. Muestra una comp elegida por el jugador en dos ventanas: el tablero (con los botones)
 * y, con ?p=items, los ítems de los campeones principales. Se ponen de acuerdo por localStorage.
 * Solo información fija, disponible antes de la partida: no lee el juego ni sugiere nada según lo que pasa en él
 * (es lo que Riot permite en overlays de TFT: https://developer.riotgames.com/docs/tft). */
(() => {
  const D = window.TFT_DATA;
  const PAGES = window.TFT_COMPS && window.TFT_COMPS.comps.length ? window.TFT_COMPS : null;
  const SITES = (PAGES && PAGES.paginas) || {};
  const FIXED = PAGES ? PAGES.comps : window.TFT_DEFAULT_COMPS || [];
  const PART = new URLSearchParams(location.search).get('p'), ITEMS = PART === 'items', PROG = PART === 'progreso', BOARD = !ITEMS && !PROG;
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
  const itemPic = id => {
    const p = pic(`${CDN}items/${id.toLowerCase()}.png`, items[id]?.name);
    p.onerror = () => { const n = el('span', 'noimg', items[id]?.name || ''); n.title = items[id]?.name || ''; p.replaceWith(n); };
    return p;
  };

  const mine = () => { try { const m = JSON.parse(localStorage.getItem('tftb.set19.mine.v1')); return Array.isArray(m) ? m : []; } catch { return []; } };
  const unitsOf = (c, s) => ((c && (s === 'early' ? c.early : c.units)) || []).filter(u => champs[u.id]);
  // La app arranca sin comp: la de la vez pasada no se recuerda
  if (app) { set('tft-overlay-comp', ''); set('tft-overlay-tengo', '[]'); }
  let compId = get('tft-overlay-comp', '');
  let stage = get('tft-overlay-etapa', 'late'), site = get('tft-overlay-pagina', 'all'), listOpen = false;
  if (BOARD) set('tft-overlay-mini', '');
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
  const glow = (ms = 500) => anim($('ov'), [{ boxShadow: 'inset 0 0 0 2px var(--accent), inset 0 0 18px var(--accent)' }, { boxShadow: 'inset 0 0 0 0 transparent, inset 0 0 0 transparent' }], ms);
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
    [{ clipPath: 'inset(0 100% 0 0)', background: 'var(--accent)', filter: 'brightness(1.8)' }, { clipPath: 'inset(0)', background: 'transparent', filter: 'none' }], 320, { delay: i * 35 }));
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
  function keyUnits(c, units) {
    const base = c.key || (c.from && FIXED.find(x => x.id === c.from)?.key);
    const main = base ? [...base.carries, ...base.tanks] : [];
    const pos = u => (main.includes(u.id) ? main.indexOf(u.id) : main.length);
    return units.filter((u, i) => (u.items || []).some(x => items[x]) && units.findIndex(x => x.id === u.id && (x.items || []).length) === i)
      .sort((a, b) => pos(a) - pos(b) || b.items.length - a.items.length).slice(0, 3);
  }
  function renderKeys(c, units) {
    const order = keyUnits(c, units);
    $('ovKeys').replaceChildren(...order.map(u => el('div', 'key',
      tickable(el('div', 'key-ch', el('div', 'foto cost-' + champs[u.id].cost, namedPic(u.id))), u.id, champs[u.id].name),
      ...u.items.filter(i => items[i]).slice(0, 3).map((i, n) => tickable(
        el('div', 'item', itemPic(i), (items[i].from || []).length ? el('span', '', ...items[i].from.map(itemPic)) : null),
        `${u.id}:${n}:${i}`, `${items[i].name} (${champs[u.id].name})`)))));
    return order.length;
  }

  // ---- Progreso de la partida: lo mueve el jugador a mano, la app no lee en qué ronda va el juego.
  // Aumentos en 2-1, 3-2 y 4-2; carrusel en la 4 de cada etapa; en Double Up, la armería para mandarle algo
  // al compañero es en la 3 para uno y en la 6 para el otro, de la etapa 3 a la 7.
  const STAGES = 7, lastOf = s => (s === 1 ? 4 : 7), AUG_AT = ['2-1', '3-2', '4-2'];
  const SAY = { aug: 'Pick an augment', car: 'Carousel', duo: 'Send to partner' }, TAB = { aug: 'Augments', car: 'Carousel', duo: 'Send' };
  const GLYPH = {
    aug: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/>', car: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>',
    duo: '<path d="M4 12h14M12 6l6 6-6 6"/>', pve: '<path d="M6 6l12 12M18 6L6 18"/>', pvp: '<circle cx="12" cy="12" r="2.5" fill="currentColor"/>',
  };
  let round = get('tft-overlay-ronda', '1-1'), duo = !!get('tft-overlay-duo', ''), moment = app ? '' : get('tft-overlay-menu', ''), since = +get('tft-overlay-inicio', '') || 0;
  const stopAt = id => { const [s, n] = id.split('-').map(Number); return AUG_AT.includes(id) ? 'aug' : s > 1 && n === 4 ? 'car' : duo && s > 2 && (n === 3 || n === 6) ? 'duo' : ''; };
  const kindAt = id => stopAt(id) || (id[0] === '1' || id.endsWith('-7') ? 'pve' : 'pvp');
  const step = (id, d) => {
    let [s, n] = id.split('-').map(Number); n += d;
    if (n > lastOf(s)) { if (s === STAGES) return id; s++; n = 1; } else if (n < 1) { if (s === 1) return id; s--; n = lastOf(s); }
    return `${s}-${n}`;
  };
  function setMoment(m) { moment = m; set('tft-overlay-menu', m); }
  function goTo(id) { round = id; set('tft-overlay-ronda', id); setMoment(stopAt(id)); render(); }
  const glyph = k => { const b = el('span'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${GLYPH[k]}</svg>`; return b.firstChild; };
  const clock = () => { const t = Math.max(0, Math.floor((Date.now() - since) / 1000)); $('pTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  function renderProg() {
    const [s, n] = round.split('-').map(Number);
    $('pRounds').replaceChildren(...Array.from({ length: lastOf(s) }, (_, i) => {
      const id = `${s}-${i + 1}`, k = kindAt(id), now = id === round;
      const b = el('button', (i + 1 < n ? 'done ' : '') + (SAY[k] ? 'stop' : ''), now ? el('span', '', id) : glyph(k));
      b.title = `${id} · ${SAY[k] || { pve: 'Monsters', pvp: 'Player combat' }[k]}`; b.setAttribute('aria-label', b.title);
      if (now) b.setAttribute('aria-current', 'step');
      b.onclick = () => goTo(id);
      return b;
    }));
    let next = round; while (!stopAt(next)) { const to = step(next, 1); if (to === next) break; next = to; }
    const k = stopAt(next), now = next === round;
    $('pSay').textContent = !k ? '' : now ? SAY[k] : `${next} ${{ aug: 'Augment', car: 'Carousel', duo: 'Send' }[k]}`;
    $('pSay').classList.toggle('now', now && !!k); $('pSay').title = now ? 'Open its menu again' : 'Go to that round';
    $('pSay').onclick = () => k && goTo(next);
    $('pBack').disabled = round === '1-1'; $('pNext').disabled = step(round, 1) === round;
    $('pDuo').setAttribute('aria-pressed', String(duo)); clock();
  }

  // ---- Menús del momento. Recomendaciones fijas de la comp elegida, las mismas que se ven antes de la partida.
  const AUG = window.TFT_AUGMENTS || { augments: {}, comps: {} };
  const traitOf = byId(D.traits);
  let find1 = '', rarity = 'all', partner = get('tft-overlay-socio', ''), choosing = false;
  const picked = () => { try { return JSON.parse(get('tft-overlay-aumentos', '[]')); } catch { return []; } };
  const lateUnits = c => (unitsOf(c, 'late').length ? unitsOf(c, 'late') : unitsOf(c, 'early'));
  // Las comps de MetaTFT no traen guía de aumentos: se usa la de la comp más parecida que sí la tiene
  const ownGuide = c => c.augments || AUG.comps[c.id] || AUG.comps[c.from] || [];
  function guideOf(c) {
    if (!c) return { list: [], like: null };
    if (ownGuide(c).length) return { list: ownGuide(c), like: null };
    const ids = new Set(lateUnits(c).map(u => u.id));
    let best = null, top = .5;
    FIXED.forEach(x => {
      if (!ownGuide(x).length) return;
      const other = new Set(lateUnits(x).map(u => u.id)), same = [...other].filter(i => ids.has(i)).length, v = same / Math.max(1, ids.size + other.size - same);
      if (v >= top) { top = v; best = x; }
    });
    return { list: best ? ownGuide(best) : [], like: best };
  }
  // Primero los de la guía de la comp; después por tier, con ventaja para los que van con sus rasgos
  function augOrder(c) {
    const { list: guide, like } = guideOf(c), count = {};
    new Set(c ? lateUnits(c).map(u => u.id) : []).forEach(id => (champs[id].traits || []).forEach(t => { count[t] = (count[t] || 0) + 1; }));
    const on = t => traitOf[t] && count[t] >= (traitOf[t].steps[0]?.min ?? 1);
    const tier = a => (a.tier ? TIERS.indexOf(a.tier) : 2.5);
    return Object.entries(AUG.augments).map(([id, a]) => {
      const g = guide.indexOf(id), t = (a.traits || []).find(on);
      return { id, a, like, guide: g >= 0, rec: guide.length ? g >= 0 : a.tier === 'S', t, key: [g >= 0 ? 0 : 1, g >= 0 ? g : tier(a) - (t ? 1 : 0)] };
    }).sort((x, y) => x.key[0] - y.key[0] || x.key[1] - y.key[1] || x.a.name.localeCompare(y.a.name));
  }
  // Componentes que más pide la comp: primero los de los campeones clave, en el orden de sus ítems
  function needs(c) {
    const out = {};
    keyUnits(c, lateUnits(c)).forEach((u, n) => u.items.forEach((i, m) => (items[i]?.from || []).forEach(p => {
      const o = out[p] = out[p] || { id: p, score: 0, count: 0, who: [] };
      o.score += 9 - n * 3 - m; o.count++; if (!o.who.includes(champs[u.id].name)) o.who.push(champs[u.id].name);
    })));
    return Object.values(out).sort((a, b) => b.score - a.score);
  }
  const face = u => { const f = el('div', 'foto cost-' + champs[u.id].cost, namedPic(u.id)); f.title = champs[u.id].name; return f; };
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9+ ]/g, '');
  function augRows(c) {
    const q = fold(find1.trim()), mineA = picked();
    const rows = augOrder(c).filter(x => (rarity === 'all' || x.a.rarity === rarity) && (!q || fold(x.a.name).includes(q)));
    const tell = x => { $('mFoot').textContent = x ? `${x.a.name}: ${x.a.desc || ''}` : ''; $('mFoot').title = x ? x.a.desc || '' : ''; };
    tell(rows[0]);
    return rows.length ? rows.slice(0, q ? 60 : 40).map(x => {
      const i = pic(`img/augments/${x.id.replace(/[^\w-]/g, '_')}.svg`, '', `${CDN}augments/${encodeURIComponent(x.a.img)}.png`);
      const on = mineA.includes(x.id), b = el('button', 'aug' + (x.rec ? ' rec' : '') + (on ? ' on' : ''), i, el('b', '', x.a.name),
        el('small', '', on ? 'Yours' : x.guide ? (x.like ? `From ${x.like.name}` : 'Recommended') : x.t ? traitOf[x.t].name : ''), el('span', 'tier', x.a.tier || '–'));
      b.onmouseenter = b.onfocus = () => tell(x);
      b.title = on ? 'Click to unmark it' : 'Click when you take it';
      b.onclick = () => {
        set('tft-overlay-aumentos', JSON.stringify(on ? mineA.filter(y => y !== x.id) : [...mineA, x.id]));
        fillMenu(); if (!on) wait(450).then(() => { if (moment === 'aug') closeMenu(); });
      };
      return b;
    }) : [el('div', 'empty', 'No augments with that name.')];
  }
  function carRows(c) {
    const list = c ? needs(c).slice(0, 6) : [];
    $('mFoot').textContent = list.length ? 'Ordered by what your main champions need first. If a champion of your comp carries one of these, take that one.' : '';
    if (!list.length) return [el('div', 'empty', c ? 'This comp has no items set.' : 'Choose a comp on the board to see what to take.')];
    return [el('div', 'comp-grid', ...list.map((o, n) => el('div', 'part' + (n ? '' : ' first'), itemPic(o.id),
      el('div', '', el('b', '', `${n + 1}. ${items[o.id].name}`), el('small', '', `×${o.count} for ${o.who[0]}`)))))];
  }
  function duoRows(c) {
    const p = find(partner);
    if (!p || choosing) {
      const q = fold(find1.trim());
      $('mFoot').textContent = 'Pick the comp your partner is playing to see what helps them.';
      const rows = [...mine(), ...FIXED].filter(x => lateUnits(x).length && (!q || fold(x.name).includes(q))).sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)).slice(0, 60).map(x => {
        const b = el('button', 'aug', el('b', '', x.name), el('small', '', SITES[x.source]?.nombre || ''), el('span', 'tier', x.tier || '–'));
        b.onclick = () => { partner = x.id; set('tft-overlay-socio', partner); choosing = false; find1 = ''; fillMenu(); };
        return b;
      });
      return rows.length ? rows : [el('div', 'empty', 'No comps with that name.')];
    }
    const own = new Set(c ? lateUnits(c).map(u => u.id) : []), uniq = lateUnits(p).filter((u, i, a) => a.findIndex(x => x.id === u.id) === i);
    const key = keyUnits(p, lateUnits(p)).map(u => u.id), rank = u => (key.includes(u.id) ? key.indexOf(u.id) : 9);
    const give = uniq.filter(u => !own.has(u.id)).sort((a, b) => rank(a) - rank(b)).slice(0, 7), both = uniq.filter(u => own.has(u.id));
    $('mFoot').textContent = 'Champions: cannon on your bench. Components and gold: Assist Armory, round 3 for one of you, round 6 for the other.'
      + (both.length ? ` You both play ${both.map(u => champs[u.id].name).join(', ')}.` : '');
    return [el('div', 'm-line', el('small', '', 'Champions'), ...give.map(face)), el('div', 'm-line', el('small', '', 'Components'), ...needs(p).slice(0, 7).map(o => itemPic(o.id)))];
  }
  function fillMenu() {
    const c = find(compId), p = find(partner), ask = moment === 'duo' && (!p || choosing), typed = moment === 'aug' || ask;
    $('mFind').hidden = !typed; $('mSay').hidden = typed; $('mRarity').hidden = moment !== 'aug';
    $('mFind').placeholder = ask ? "Your partner's comp…" : 'Find an augment…'; if ($('mFind').value !== find1) $('mFind').value = find1;
    $('mSay').textContent = moment === 'car' ? 'Take the first one you can reach' : p ? `Send: ${p.name}` : '';
    const change = $('mChange'); if (change) change.remove();
    if (moment === 'duo' && !ask) { const b = el('button', 'm-change', 'Change'); b.id = 'mChange'; b.onclick = () => { choosing = true; fillMenu(); }; $('mSay').after(b); }
    $('mMain').replaceChildren(...{ aug: augRows, car: carRows, duo: duoRows }[moment](c));
  }
  function renderMenu() {
    tabs($('mTabs'), ['aug', 'car', ...(duo || moment === 'duo' ? ['duo'] : [])].map(k => [k, TAB[k]]), moment, k => { openMenu(k); });
    if (moment === 'aug') tabs($('mRarity'), [['all', 'All'], ['silver', 'Silver'], ['gold', 'Gold'], ['prismatic', 'Prism.']], rarity, k => { rarity = k; renderMenu(); $('mMain').scrollTop = 0; });
    fillMenu();
  }
  function openMenu(k) { find1 = ''; choosing = false; setMoment(k); render(); $('mMain').scrollTop = 0; }
  const typing = on => app && app.typing && app.typing(on); // en la app, mientras se escribe la ventana toma el teclado
  function closeMenu() { typing(false); setMoment(''); grow(render); anim($('ovBody'), [{ opacity: 0 }, { opacity: 1 }], 160); }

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
      empty = !(c && renderKeys(c, units)) || mini || !!moment || !playing; // con un menú abierto, lo demás se achica
      return fit();
    }
    if (PROG) {
      $('ovProg').hidden = false; $('ovBody').hidden = true; empty = !playing;
      renderProg(); return fit();
    }
    const menuOn = playing && !!moment;
    $('ovMenu').hidden = !menuOn; if (menuOn) renderMenu();
    $('ov').classList.toggle('idle', !playing); $('ovStart').hidden = playing; $('ovHead').hidden = !playing || menuOn;
    $('ovName').replaceChildren(...(c ? [el('span', 'tier', c.tier || '–'), el('span', '', c.name)] : [el('span', '', 'Choose a comp')]), el('i', '', '▾'));
    $('ovName').setAttribute('aria-expanded', String(listOpen));
    $('ovList').hidden = mini || !listOpen || !playing || menuOn;
    $('ovBody').hidden = mini || listOpen || !c || !playing || menuOn;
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
  $('mClose').onclick = closeMenu;
  $('mFind').oninput = () => { find1 = $('mFind').value; fillMenu(); $('mMain').scrollTop = 0; };
  $('mFind').onpointerdown = () => typing(true); $('mFind').onblur = () => typing(false);
  $('mFind').onkeydown = e => { if (e.key === 'Enter') { const b = $('mMain').querySelector('button'); if (b) b.click(); } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && BOARD && moment) closeMenu(); });
  $('pBack').onclick = () => goTo(step(round, -1)); $('pNext').onclick = () => goTo(step(round, 1));
  $('pFind').onclick = () => { setMoment(moment === 'aug' ? '' : 'aug'); };
  $('pDuo').onclick = () => { duo = !duo; set('tft-overlay-duo', duo ? '1' : ''); setMoment(stopAt(round)); render(); };
  if (PROG) setInterval(() => { if (playing && shown) clock(); }, 1000);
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
      if (on && BOARD) {
        since = Date.now(); set('tft-overlay-inicio', since); round = '1-1'; set('tft-overlay-ronda', round); setMoment(''); set('tft-overlay-aumentos', '[]');
        got.clear(); saveGot(); setMini(false); listOpen = !find(compId); } // partida nueva: sin marcas; sin comp, se elige ahí
      if (!BOARD) { if (on) { loadGot(); mini = false; moment = ''; round = '1-1'; since = Date.now(); } return render(); }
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
    const sunk = { transform: PROG ? 'translateY(-36px)' : 'translateY(140px) scale(.85)', opacity: 0 }; // el progreso se va para arriba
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
    else if (k === 'tft-overlay-ronda') { round = e.newValue || '1-1'; if (!ITEMS) render(); }
    else if (k === 'tft-overlay-inicio') { since = +e.newValue || 0; if (PROG) clock(); }
    else if (k === 'tft-overlay-duo') { duo = !!e.newValue; render(); }
    else if (k === 'tft-overlay-menu') {
      const was = moment; moment = e.newValue || '';
      if (moment === was) return;
      find1 = ''; choosing = false;
      if (BOARD) { grow(render); anim($(moment ? 'ovMenu' : 'ovBody'), [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], 260); if (moment) glow(); }
      else if (ITEMS) { if (moment && !empty) await anim($('ov'), [{ opacity: op, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }], 140); render(); }
    } else if (k === 'tft-overlay-opacidad') fade(+e.newValue || 1);
    else if (k === 'tftb.set19.mine.v1') render();
  });
  if (ITEMS) $('ov').classList.add('items');
  if (PROG) $('ov').classList.add('prog');
  paint();
  render();
  new ResizeObserver(() => fit()).observe($('ov'));
})();
