// Avisa cuando TFT se abre o se cierra. Solo mira si el programa figura en la lista de procesos de Windows:
// no se conecta con el juego ni lee nada de él.
const { execFile, spawn } = require('child_process');
const fs = require('fs'), path = require('path');
// https://support.riotgames.com/en-us/riot/security/configure-your-firewall (TFTClient.exe y TFTClient-Win64-Shipping)
function running() {
  return new Promise(ok => {
    const done = (e, out) => ok(e && !out ? null : /TFTClient/i.test(out || ''));
    if (process.platform === 'win32') execFile('tasklist', ['/FI', 'IMAGENAME eq TFTClient*', '/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 8000 }, done);
    else execFile('ps', ['-eo', 'comm'], done); // solo para desarrollar en Linux
  });
}
// onChange(true) al abrirse, onChange(false) al cerrarse. Devuelve la función que lo frena.
function watch(onChange, every = 5000) {
  let last = false, stopped = false, t = null;
  (async function loop() {
    const now = await running();
    if (stopped) return;
    if (now !== null && now !== last) { last = now; onChange(now); }
    t = setTimeout(loop, every);
  })();
  return () => { stopped = true; clearTimeout(t); };
}
// Qué programa está al frente (adelante.exe, ver adelante.cs). onName recibe el nombre del programa en cada cambio.
// Si el ayudante falta o se corta avisa con null, y el overlay se muestra como si TFT estuviera siempre adelante.
function front(onName) {
  const file = [path.join(process.resourcesPath || '', 'adelante.exe'), path.join(__dirname, 'adelante.exe')].find(f => fs.existsSync(f));
  if (!file) { onName(null); return () => {}; }
  let stopped = false, rest = '';
  const p = spawn(file, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  p.stdin.on('error', () => {});
  p.stdout.setEncoding('utf8').on('data', d => { const l = (rest + d).split(/\r?\n/); rest = l.pop(); if (!stopped && l.length) onName(l[l.length - 1]); });
  const gone = () => { if (!stopped) { stopped = true; onName(null); } };
  p.on('error', gone); p.on('exit', gone);
  return () => { stopped = true; p.stdin.end(); };
}
module.exports = { watch, front };
