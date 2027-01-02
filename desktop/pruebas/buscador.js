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
  await tab('tftApp.match()'); await S(1500);
  await tab("document.querySelector('#ovComps button').click()"); await S(1000);
  await prog("for (let i = 0; i < 4; i++) document.getElementById('pNext').click()"); await S(1200);
  ok(await tab("!document.getElementById('ovMenu').hidden"), 'en 2-1 se abre el menú de aumentos');
  ok(await tab("document.getElementById('mFind').hidden"), 'los demás aumentos arrancan plegados');
  await tab("document.getElementById('mAll').click()"); await S(400);
  ps('juego'); await S(800);
  const game = ps('activa'); console.log('    ventana del juego:', game);
  const [x, y] = JSON.parse(await tab("(() => { const r = document.getElementById('mFind').getBoundingClientRect(); return JSON.stringify([screenX + r.x + r.width / 2, screenY + r.y + r.height / 2].map(v => Math.round(v * devicePixelRatio))); })()"));
  ps('clic', x, y); await S(1000);
  ps('teclas', 'glass'); await S(800);
  const v = await tab("document.getElementById('mFind').value"); ok(v === 'glass', `escribir en el buscador (quedó "${v}")`);
  ok(/Glass Cannon/.test(await tab("document.getElementById('mMain').textContent")), 'encuentra el aumento');
  ps('teclas', '{ESC}'); await S(1200);
  ok(await tab("document.getElementById('ovMenu').hidden"), 'Esc vuelve al tablero');
  const now = ps('activa'); ok(now === game, `el teclado vuelve al juego (${now})`);
  // y si en vez de Esc se toca el juego con el buscador abierto
  await prog("document.getElementById('pFind').click()"); await S(900);
  ps('clic', x, y); await S(800); ps('teclas', 'x'); await S(400);
  ok(await tab("document.getElementById('mFind').value") === 'x', 'se puede volver a escribir');
  ps('clic', 300, 300); await S(1000);
  const last = ps('activa'); ok(last === game, `al tocar el juego el teclado queda en el juego (${last})`);
  await tab("document.getElementById('mClose').click()"); await S(900); // con el menú abierto los ítems están escondidos
  ok(JSON.parse(await prog('JSON.stringify([screenY, innerWidth > 100])'))[1], 'la barra de progreso está');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
