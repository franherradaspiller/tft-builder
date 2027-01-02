/* Cartel de versión nueva (solo en la app de Windows): aparece con un rebote, muestra la descarga y ofrece reiniciar.
 * No sale mientras hay una partida iniciada. «Later» lo guarda hasta la próxima vez que se abre la ventana. */
(() => {
  const app = window.tftApp || window.tftAppDemo; // la vista previa trae un puente de mentira
  if (!app || !app.onUpdate) return;
  const css = `
.upd{position:fixed;left:50%;bottom:28px;z-index:80;translate:-50% 0;width:min(460px,calc(100vw - 24px));display:grid;grid-template-columns:54px minmax(0,1fr);gap:4px 16px;align-items:center;padding:18px 20px;border-radius:16px;
  background:var(--panel);color:var(--text);border:2px solid var(--accent);box-shadow:0 18px 50px rgba(0,0,0,.6);overflow:hidden}
.upd[hidden]{display:none}
.upd-logo{position:relative;width:54px;height:54px;grid-row:span 2}
.upd-logo svg{position:absolute;inset:0;width:100%;height:100%}
.upd-hex{fill:var(--accent)}.upd-arrow{fill:none;stroke:var(--panel);stroke-width:8;stroke-linecap:round;stroke-linejoin:round}
.upd-ring{fill:none;stroke:var(--accent);stroke-width:5;opacity:0}
.upd h2{margin:0;font-size:18px;line-height:1.2}.upd p{margin:0;color:var(--muted);font-size:13px}
.upd-bar{grid-column:1/-1;height:8px;margin-top:10px;border-radius:4px;background:var(--line);overflow:hidden}
.upd-bar i{display:block;height:100%;width:100%;border-radius:4px;background:var(--accent);transform-origin:0 0;transform:scaleX(0);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.upd-act{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.upd-act button{min-height:36px;padding:0 16px;border-radius:9px;border:1px solid var(--line);background:none;color:var(--text);font:600 14px system-ui,"Segoe UI",sans-serif;cursor:pointer}
.upd-act button:hover{border-color:var(--accent)}.upd-act button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.upd-act .go{background:var(--accent);border-color:var(--accent);color:var(--bg)}:root[data-theme="light"] .upd-act .go{background:#efc53a;border-color:#efc53a;color:#111}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const HEX = 'M50 4l40 23v46L50 96 10 73V27z';
  const box = document.createElement('section');
  box.className = 'upd'; box.hidden = true; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
  box.innerHTML = `<div class="upd-logo"><svg viewBox="0 0 100 100" overflow="visible" aria-hidden="true"><path class="upd-ring" d="${HEX}"/><path class="upd-hex" d="${HEX}"/><path class="upd-arrow" pathLength="1"/></svg></div>
<h2></h2><p></p><div class="upd-bar" hidden><i></i></div><div class="upd-act"><button class="later">Later</button><button class="go"></button></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s);
  const OUT = 'cubic-bezier(.2,.8,.2,1)', SPRING = 'cubic-bezier(.34,1.7,.5,1)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const A = (e, k, ms, o = {}) => (calm.matches ? e.animate([{ opacity: 0 }, { opacity: 1 }], 120) : e.animate(k, { duration: ms, easing: OUT, fill: 'backwards', ...o })).finished.catch(() => {});
  const ring = (delay = 0) => calm.matches || A($('.upd-ring'), [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 }], 620, { delay });
  $('.upd-ring').style.transformOrigin = $('.upd-hex').style.transformOrigin = '50px 50px';
  const draw = (d, delay) => { const p = $('.upd-arrow'); p.setAttribute('d', d); p.style.strokeDasharray = 1; A(p, [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], 320, { delay }); };
  const DOWN = 'M50 28v40M33 53l17 17 17-17', TICK = 'M31 51l14 14 25-29';

  let state = {}, playing = false, later = '', was = '';
  function enter() {
    A(box, [{ transform: 'translateY(140%) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 520, { easing: SPRING });
    A($('.upd-hex'), [{ transform: 'translateY(-70px) rotate(-60deg) scale(.3)' }, { transform: 'none', offset: .6 }, { transform: 'scale(1.18,.8)', offset: .75 }, { transform: 'none' }], 640, { delay: 220 });
    ring(640); ring(900);
    [...box.querySelectorAll('h2, p, .upd-act button')].forEach((e, i) => A(e, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { delay: 320 + i * 60, easing: SPRING }));
    if (!calm.matches) $('.go').animate([{ scale: 1 }, { scale: 1.07 }, { scale: 1 }], { duration: 700, delay: 1500, iterations: 3, easing: 'ease-in-out' });
  }
  async function leave() { await A(box, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60%) scale(.9)', opacity: 0 }], 200, { easing: 'ease-in', fill: 'both' }); box.hidden = true; box.getAnimations().forEach(a => a.cancel()); }
  function paint() {
    const s = state.status, failed = s === 'error' && (was === 'downloading' || was === 'failed');
    const kind = failed ? 'failed' : ['available', 'downloading', 'ready'].includes(s) ? s : '';
    const show = !!kind && !playing && later !== state.version + kind;
    if (!kind) { if (!box.hidden && s !== 'checking') leave(); was = s === 'checking' ? was : ''; return; }
    const v = state.version || '';
    $('h2').textContent = { available: `Version ${v} is out`, downloading: `Downloading ${v}`, ready: `Version ${v} is ready`, failed: 'The update did not download' }[kind];
    $('p').textContent = { available: state.current ? `You have ${state.current}. It takes a moment and keeps your comps.` : 'It takes a moment and keeps your comps.', downloading: `${state.percent || 0}% · you can keep using the app`, ready: 'The app closes and opens again by itself.', failed: 'Check your connection and try again.' }[kind];
    $('.upd-bar').hidden = kind !== 'downloading'; $('.upd-bar i').style.transform = `scaleX(${(state.percent || 0) / 100})`;
    $('.go').hidden = kind === 'downloading'; $('.go').textContent = { available: 'Update now', ready: 'Restart and update', failed: 'Try again' }[kind] || '';
    $('.later').textContent = kind === 'downloading' ? 'Hide' : 'Later';
    if (kind !== was) { draw(kind === 'ready' ? TICK : DOWN, box.hidden ? 820 : 60); if (!box.hidden) ring(120); }
    was = kind;
    if (show && box.hidden) { box.hidden = false; enter(); } else if (!show && !box.hidden) leave();
  }
  $('.go').onclick = () => { A($('.go'), [{ scale: 1 }, { scale: .86, offset: .35 }, { scale: 1 }], 300, { easing: SPRING }); app.update(); };
  $('.later').onclick = () => { later = state.version + was; leave(); };
  app.onUpdate(s => { state = s; paint(); });
  app.onMatch(on => { playing = on; paint(); });
})();
