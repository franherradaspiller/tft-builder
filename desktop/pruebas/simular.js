// Actualizador de mentira para ver los carteles sin publicar nada: TFT_SIMULAR=9.9.9 en la app de prueba. No va en el instalador.
const { EventEmitter } = require('events');
const u = module.exports = new EventEmitter(), S = ms => new Promise(r => setTimeout(r, ms));
u.checkForUpdates = async () => { await S(700); u.emit('update-available', { version: process.env.TFT_SIMULAR }); };
u.downloadUpdate = async () => { for (let p = 0; p <= 100; p += 4) { u.emit('download-progress', { percent: p }); await S(120); } u.emit('update-downloaded'); };
u.quitAndInstall = () => { const { app } = require('electron'); app.relaunch(); app.quit(); };
