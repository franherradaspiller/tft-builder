// Prueba en Windows del buscador de aumentos: escribe de verdad y mira que el teclado vuelva a la ventana del juego.
// Maneja la app abierta con --remote-debugging-port=9333; el mouse y el teclado los mueve ventana.ps1.
const { execFileSync } = require('child_process'), path = require('path');
const S = ms => new Promise(r => setTimeout(r, ms));
const ps = (...a) => execFileSync('pwsh', ['-NoProfile', '-File', path.join(__dirname, 'ventana.ps1'), ...a.map(String)], { encoding: 'utf8' }).trim();
async function page(q) {
  const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.url.includes(q));
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let n = 0; const on = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (on[d.id]) on[d.id](d.result); };
  return e => new Promise(r => { on[++n] = x => r(x.result.value); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } })); });
}
const ok = (c, t) => { if (!c) throw new Error('FALLA ' + t); console.log('OK  ' + t); };
(async () => {
  const tab = await page('p=tablero'), prog = await page('p=progreso');
  // «Start match» se toca con el mouse y se transforma en la barra de rondas, que tiene que quedar en su lugar y recibir clics
  const box = id => prog(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return JSON.stringify([screenX + r.x + r.width / 2, screenY + r.y + r.height / 2].map(v => Math.round(v * devicePixelRatio))); })()`).then(JSON.parse);
  ok(await prog("!document.getElementById('ovStart').hidden && document.getElementById('ovProg').hidden"), 'antes de empezar está «Start match»');
  ps('clic', ...await box('ovGo')); await S(2200);
  ok(await prog("document.getElementById('ovStart').hidden && !document.getElementById('ovProg').hidden && !document.querySelector('.morph')"), 'al tocarlo se transforma en la barra de rondas');
  ok(await prog("Math.abs(screenX + innerWidth / 2 - screen.width / 2) < 3 && Math.abs(innerWidth - document.getElementById('ov').offsetWidth * (+document.body.style.zoom || 1)) < 4"), 'la barra queda centrada y la ventana, a su medida');
  ps('clic', ...await box('pDuo')); await S(500);
  ok(await prog("document.getElementById('pDuo').getAttribute('aria-pressed') === 'true'"), 'la barra recibe los clics');
  ps('clic', ...await box('pDuo')); await S(500);
  await tab("document.querySelector('#ovComps button').click()"); await S(1000);
  await prog("for (let i = 0; i < 4; i++) document.getElementById('pNext').click()"); await S(1200);
  const pick = await page('p=aumentos');
  ok(await pick("document.querySelectorAll('.k-ask button').length === 3"), 'en 2-1 pregunta qué tipo de aumento salió');
  ok(await pick("Math.abs(screenX + innerWidth / 2 - screen.width / 2) < 3 && screenY < screen.height / 3"), 'el menú de aumentos queda al medio, debajo de la barra');
  ps('clic', ...JSON.parse(await pick("(() => { const r = document.querySelector('.k-ask .k-prismatic').getBoundingClientRect(); return JSON.stringify([screenX + r.x + r.width / 2, screenY + r.y + r.height / 2].map(v => Math.round(v * devicePixelRatio))); })()"))); await S(800);
  ok(await pick("(() => { const r = new Set(Object.values(window.TFT_AUGMENTS.augments).filter(a => a.rarity === 'prismatic').map(a => a.name)), n = [...document.querySelectorAll('.k-aug b')].map(b => b.textContent); return n.length > 11 && n.every(x => r.has(x)); })()"), 'recomienda solo los de ese tipo');
  ps('juego'); await S(800);
  const game = ps('activa'); console.log('    ventana del juego:', game);
  const [x, y] = JSON.parse(await pick("(() => { const r = document.getElementById('kFind').getBoundingClientRect(); return JSON.stringify([screenX + r.x + r.width / 2, screenY + r.y + r.height / 2].map(v => Math.round(v * devicePixelRatio))); })()"));
  ps('clic', x, y); await S(1000);
  ps('teclas', 'glass'); await S(800);
  const v = await pick("document.getElementById('kFind').value"); ok(v === 'glass', `escribir en el buscador (quedó "${v}")`);
  ok(/Glass Cannon/.test(await pick("document.getElementById('kMain').textContent")), 'encuentra el aumento');
  ps('teclas', '{ESC}'); await S(1200);
  ok(await tab("localStorage.getItem('tft-overlay-menu') === '' && !document.getElementById('ovBody').hidden"), 'Esc cierra el menú y vuelve el tablero');
  const now = ps('activa'); ok(now === game, `el teclado vuelve al juego (${now})`);
  // y si en vez de Esc se toca el juego con el buscador abierto
  await prog("document.getElementById('pFind').click()"); await S(900);
  ps('clic', x, y); await S(800); ps('teclas', 'x'); await S(400);
  ok(await pick("document.getElementById('kFind').value") === 'x', 'se puede volver a escribir');
  ps('clic', 300, 700); await S(1000);
  const last = ps('activa'); ok(last === game, `al tocar el juego el teclado queda en el juego (${last})`);
  await pick("document.getElementById('kClose').click()"); await S(900);
  await tab("document.querySelector('#ovNav button:nth-of-type(2)').click()"); await S(500);
  ok(await tab("document.querySelectorAll('.i-key').length > 0 && !document.getElementById('ovMenu').hidden"), 'la solapa Items muestra los ítems');
  await tab("document.querySelector('#ovNav button:nth-of-type(1)').click()"); await S(900);
  ok(await tab("document.getElementById('ovMenu').hidden && !document.getElementById('ovBody').hidden"), 'la solapa Comp muestra el tablero');
  ok(JSON.parse(await prog('JSON.stringify([screenY, innerWidth > 100])'))[1], 'la barra de progreso está');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
