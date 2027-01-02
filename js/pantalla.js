/* Solo en la app de Windows (y su vista previa). Se carga en el <head>, antes de dibujar:
 * - agranda todo según la pantalla: la página está pensada para 1680x945 y de ahí crece o se achica (css/pantalla.css usa --z);
 * - pasa los botones de esconder a los paneles que esconden;
 * - sin borde de ventana, pone los botones de minimizar y cerrar en la barra de arriba. */
(() => {
  const app = window.tftApp || window.tftAppDemo, html = document.documentElement;
  const size = () => html.style.setProperty('--z', innerWidth > 1200 ? Math.min(3, Math.max(.8, Math.min(innerWidth / 1680, innerHeight / 945))).toFixed(3) : 1);
  size(); addEventListener('resize', size);
  if (app && app.win) app.onState(s => html.classList.toggle('sin-borde', !!s.settings.pantallaCompleta));
  const ARROW = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  addEventListener('DOMContentLoaded', () => {
    const comps = document.getElementById('togComps'), aug = document.getElementById('togAum'), right = document.getElementById('panelAum');
    comps.innerHTML = ARROW('M15 5l-7 7 7 7') + '<span>Comps</span>'; comps.setAttribute('aria-label', 'Comps panel');
    aug.innerHTML = ARROW('M9 5l7 7-7 7') + '<span>Augments and items</span>'; aug.setAttribute('aria-label', 'Augments and items panel');
    document.querySelector('#panelComps .head-actions').append(comps);
    const head = document.createElement('div'); head.className = 'panel-head'; head.append(aug, right.querySelector('h3')); right.prepend(head);
    // «Clear board» va adentro del tablero; el código para TFT se copia desde el overlay (Import)
    document.querySelector('.board-wrap').append(document.getElementById('btnClear')); document.getElementById('btnShare').hidden = true;
    if (!app || !app.win) return;
    const box = document.createElement('div'); box.className = 'win-btns';
    [['min', 'Minimize', 'M5 12h14'], ['window', 'Leave full screen (F11)', 'M8 8V5h11v11h-3M5 8h11v11H5z'], ['close', 'Close', 'M6 6l12 12M18 6 6 18']].forEach(([what, name, d]) => {
      const b = document.createElement('button'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.innerHTML = ARROW(d); if (what === 'close') b.className = 'x';
      b.onclick = () => (what === 'window' ? app.set('pantallaCompleta', false) : app.win(what)); box.append(b);
    });
    document.querySelector('.topbar').append(box);
  });
})();
