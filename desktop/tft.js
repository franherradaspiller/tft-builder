// Avisa cuando TFT se abre o se cierra. Solo mira si el programa figura en la lista de procesos de Windows:
// no se conecta con el juego ni lee nada de él.
const { execFile } = require('child_process');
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
module.exports = { watch };
