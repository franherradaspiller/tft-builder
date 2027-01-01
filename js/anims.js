/* Animaciones de la página (estilo «Rebote»). No toca js/app.js: escucha los clics, deja que la página
 * se redibuje y anima lo que cambió antes de que se vea. Con «reducir movimiento» en el sistema, casi no se mueve nada. */
(() => {
  const OUT = 'cubic-bezier(.2,.8,.2,1)', SPR = 'cubic-bezier(.34,1.7,.5,1)', IN = 'cubic-bezier(.6,0,.8,.3)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = (e, k, d, o = {}) => e ? e.animate(calm.matches ? [{ opacity: .4 }, { opacity: 1 }] : k,
    { duration: calm.matches ? 120 : d, easing: OUT, fill: 'backwards', ...o, ...(calm.matches ? { delay: 0 } : {}) }).finished.catch(() => {}) : Promise.resolve();
  const seen = e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; };
  const st = document.createElement('style');
  st.textContent = '.fx{position:fixed;pointer-events:none;z-index:70}html.vt::view-transition-old(root),html.vt::view-transition-new(root){animation:none;mix-blend-mode:normal}';
  document.head.append(st);

  // ---- Efectos ----
  const tap = e => A(e, [{ scale: 1 }, { scale: .84, offset: .35 }, { scale: 1 }], 320, { easing: SPR });
  const hover = e => A(e.querySelector('.hexi, .pic, .champ-circ') || e, [{ translate: '0 0' }, { translate: '0 -7px', offset: .4 }, { translate: '0 0' }], 380, { easing: SPR });
  // El marco de la solapa viaja de la vieja a la nueva
  function slide(from, el) {
    if (!from || !el || calm.matches) return;
    const to = el.getBoundingClientRect();
    if (!to.width || !from.width || (Math.abs(to.left - from.left) < 1 && Math.abs(to.top - from.top) < 1)) return;
    const n = document.createElement('div'), b = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    n.className = 'fx'; n.style.cssText = `border:2px solid var(--accent);border-radius:${getComputedStyle(el).borderRadius}`; Object.assign(n.style, b(to)); document.body.append(n);
    A(n, [b(from), b(to)], 400, { easing: SPR }).then(() => A(n, [{ opacity: 1 }, { opacity: 0 }], 160)).then(() => n.remove());
  }
  function rows(list) {
    const it = list.filter(seen), step = Math.min(35, 420 / (it.length || 1));
    it.forEach((e, i) => A(e, [{ transform: 'translateY(-14px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, { delay: i * step, easing: SPR }));
  }
  const cells = () => $$('#board .cell');
  const boardIn = () => cells().filter(c => c.classList.contains('filled')).forEach((c, i) =>
    A(c, [{ transform: 'translateY(-20px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 400, { delay: i * 45, easing: SPR }));
  function infoIn() {
    A($('#compHeader'), [{ transform: 'translateY(-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, { easing: SPR });
    ['#traits .trait', '#boardAugs .aug', '#boardItems .bitem', '#boardFill .champ'].forEach((s, n) => $$(s).forEach((e, i) =>
      A(e, [{ transform: n ? 'scale(.4)' : 'translateX(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, { delay: 80 + i * 35, easing: SPR })));
  }
  const put = c => A(c, [{ transform: 'translateY(-46px) scale(1.25)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .55 }, { transform: 'scale(1.14,.84)', offset: .7 }, { transform: 'none' }], 460, { easing: 'ease-out' });
  // El ítem vuela desde la lista hasta el campeón (una copia suelta, para que los paneles no la corten)
  let lastItem = null;
  function item(c) {
    const im = $$('.uitems img', c).pop(); if (!im || calm.matches) return;
    const r = im.getBoundingClientRect(), f = lastItem || { left: r.left + 120, top: r.top - 90, width: 34 }, n = im.cloneNode();
    n.className = 'fx'; n.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:3px;transform-origin:0 0`; document.body.append(n);
    A(n, [{ transform: `translate(${f.left - r.left}px,${f.top - r.top}px) scale(${f.width / r.width})` }, { transform: 'none' }], 390, { easing: 'ease-in-out', fill: 'both' }).then(() => n.remove());
    A(im, [{ opacity: 0 }, { opacity: 0 }], 385); A(im, [{ transform: 'none' }, { transform: 'scale(1.6)', offset: .4 }, { transform: 'none' }], 240, { delay: 385 });
  }
  function star(c) {
    A(c.querySelector('.stars'), [{ transform: 'scale(2.8) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { easing: SPR });
    A(c.querySelector('.hexi'), [{ transform: 'none' }, { transform: 'scale(.9)', offset: .5 }, { transform: 'none' }], 380);
  }
  // Lo que se fue del tablero: una copia de lo viejo se cae mientras queda el lugar vacío
  function gone(list) {
    if (calm.matches) return;
    list.forEach(([old, now], n) => {
      const g = document.createElement('div'); g.className = 'cell'; g.style.cssText = 'position:absolute;inset:0;z-index:4;pointer-events:none'; g.append(...old.childNodes); now.append(g);
      A(g, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px)', opacity: 1, offset: .3 }, { transform: 'translateY(110px) rotate(35deg)', opacity: 0 }], 480, { delay: n * 40, easing: IN, fill: 'both' }).then(() => g.remove());
    });
  }
  function load() {
    A($('.brand'), [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, { easing: SPR });
    ['#panelComps', '.center', '#panelAum'].forEach((s, i) => A($(s), [{ transform: ['translateX(-70px)', 'translateY(40px)', 'translateX(70px)'][i], opacity: 0 }, { transform: 'none', opacity: 1 }], 520, { delay: i * 70, easing: 'cubic-bezier(.3,1.35,.5,1)' }));
    document.documentElement.style.overflowX = 'clip'; setTimeout(() => { document.documentElement.style.overflowX = ''; }, 800); // sin barra horizontal mientras entran
    boardIn();
  }
  function tray(btn) {
    if (calm.matches) return;
    const left = btn.dataset.tray === 'comps', p = $(left ? '#panelComps' : '#panelAum'), on = btn.getAttribute('aria-pressed') === 'true', h = document.documentElement;
    if (!matchMedia('(min-width: 1201px)').matches) { if (on) A(p, [{ transform: 'translateY(-20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, { easing: SPR }); return; }
    const ow = $(left ? '#panelAum' : '#panelComps').offsetWidth, W = left ? 330 : 260, D = 460, side = left ? 'marginLeft' : 'marginRight';
    const col = w => { const a = left ? [w, ow] : [ow, w]; return { gridTemplateColumns: !ow ? (left ? `${w}px minmax(0,1fr)` : `minmax(0,1fr) ${w}px`) : `${a[0]}px minmax(0,1fr) ${a[1]}px` }; };
    const way = k => on ? k : k.reverse();
    p.style.cssText = `display:block;width:${W}px;justify-self:${left ? 'end' : 'start'}`; h.style.overflowX = 'clip';
    A($('.center'), way([{ [side]: '-12px' }, { [side]: 0 }]), D);
    A(p, way([{ opacity: 0 }, { opacity: 1 }]), D * .8, { fill: 'both' });
    const id = p._t = {};
    A($('.layout'), way([col(0), col(W)]), D, { easing: on ? 'cubic-bezier(.3,1.45,.5,1)' : OUT }).then(() => {
      if (p._t !== id) return;
      p.style.cssText = ''; h.style.overflowX = ''; p.getAnimations().forEach(a => a.cancel());
    });
  }
  // El tema nuevo se asoma en un círculo desde el botón, vuelve y cubre todo
  let passing = false;
  function theme(b) {
    const h = document.documentElement, r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.05, c = k => `circle(${k}px at ${x}px ${y}px)`;
    h.classList.add('vt');
    const t = document.startViewTransition(() => { passing = true; b.click(); passing = false; });
    t.ready.then(() => h.animate({ clipPath: [c(0), c(R * .22), c(R * .12), c(R)], offset: [0, .3, .45, 1] }, { duration: 750, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    t.finished.catch(() => {}).then(() => h.classList.remove('vt'));
  }

  // ---- Qué se tocó y qué cambió ----
  // [parte, qué se toca, cuál queda activa, qué lista entra]
  const KINDS = [['list', '#listTabs .tab', '#listTabs .active', '#tierlist .comp-chip, #tierlist .emb-opt, #tierlist .vtab'], ['tier', '.vtab', '.vtab.active', '.tier-body .comp-chip'],
    ['site', '.site-bar .site-pill', '.site-bar .on', '.tier-body .comp-chip'], ['comp', '.comp-chip:not(.new-comp), .version-bar button'], ['stage', '#stageTabs .tab', '#stageTabs .active'],
    ['cost', '#costTabs .tab, #unlockFilter button', '#costTabs .active', '#pool .champ'], ['aug', '#augTabs .tab', '#augTabs .active', '.aug-list .aug-item'],
    ['item', '#itemTabs .tab', '#itemTabs .active', '#items img'], ['tray', '.tray']];
  const info = c => ({ c, id: c.querySelector('.uname')?.textContent || '', stars: (c.querySelector('.stars')?.textContent || '').length, n: c.querySelectorAll('.uitems img').length });
  function before(e) {
    const t = e.target, click = e.type === 'click'; if (!(t instanceof Element) || passing) return;
    if (click) {
      const b = t.closest('#themeSwitch button');
      if (b && document.startViewTransition && !calm.matches) { e.stopImmediatePropagation(); e.preventDefault(); tap(b); theme(b); return; }
      const im = t.closest('#items img'); if (im) lastItem = im.getBoundingClientRect();
    }
    const [k, , act, list] = click && KINDS.find(x => t.closest(x[1])) || [];
    const btn = click ? t.closest('button, .comp-chip, .champ, #items img') : null;
    const sel = btn && (btn.id ? '#' + btn.id : btn.tagName + (btn.classList[0] ? '.' + btn.classList[0] : '')), ix = sel && $$(sel).indexOf(btn);
    const old = cells().map(info), from = act && $(act)?.getBoundingClientRect();
    requestAnimationFrame(() => {
      const el = btn && (btn.isConnected ? btn : $$(sel)[ix]); if (el && seen(el)) tap(el);
      if (k === 'tray') return tray(btn);
      if (from) slide(from, $(act));
      if (list) rows($$(list));
      const now = cells().map(info); if (!old[0] || !now[0] || old[0].c === now[0].c) return;
      if (k === 'comp' || k === 'stage') { boardIn(); infoIn(); return; }
      const count = (l, id) => l.filter(x => x.id === id).length, out = [];
      now.forEach((n, i) => { const o = old[i];
        if (n.id && n.id !== o.id) put(n.c); else if (n.id && n.n > o.n) item(n.c); else if (n.id && n.stars !== o.stars) star(n.c);
        if (o.id && !n.id && count(now, o.id) < count(old, o.id)) out.push([o.c, n.c]); });
      if (out.length) gone(out);
    });
  }
  ['click', 'drop', 'contextmenu'].forEach(t => addEventListener(t, before, true));
  addEventListener('dragstart', e => { const im = e.target.closest?.('#items img'); if (im) lastItem = im.getBoundingClientRect(); }, true);
  let hov = null;
  addEventListener('mouseover', e => { const h = e.target.closest?.('.champ, .cell.filled, .bitem, .comp-chip, #items img'); if (h !== hov) { hov = h; if (h && matchMedia('(hover: hover)').matches) hover(h); } });
  const toast = $('#toast'); let shown = false;
  new MutationObserver(() => { const on = toast.classList.contains('show'); if (on && !shown) A(toast, [{ translate: '0 60px', scale: .8 }, { translate: '0 0', scale: 1 }], 460, { easing: SPR }); shown = on; }).observe(toast, { attributes: true, attributeFilter: ['class'] });
  load();
})();
