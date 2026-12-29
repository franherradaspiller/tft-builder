// Versiones nuevas de la app: avisa, y las baja e instala solo cuando el usuario toca el botón (nunca en medio de una partida).
// estado: idle | checking | available | downloading | ready | none | error
function create(updater, onChange) {
  const st = { status: 'idle', version: null, percent: 0 };
  const set = o => { Object.assign(st, o); onChange(st); };
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.logger = null;
  updater.on('update-available', i => set({ status: 'available', version: i.version }));
  updater.on('update-not-available', () => set({ status: 'none' }));
  updater.on('download-progress', p => { const n = Math.floor(p.percent); if (n !== st.percent) set({ status: 'downloading', percent: n }); });
  updater.on('update-downloaded', () => set({ status: 'ready' }));
  updater.on('error', () => set({ status: 'error' }));
  const busy = () => ['checking', 'downloading', 'ready'].includes(st.status);
  return {
    state: st,
    async check() { if (busy() || st.status === 'available') return; set({ status: 'checking' }); try { await updater.checkForUpdates(); } catch { set({ status: 'error' }); } },
    async download() { if (busy()) return; set({ status: 'downloading', percent: 0 }); try { await updater.downloadUpdate(); } catch { set({ status: 'error' }); } },
    install() { if (st.status === 'ready') updater.quitAndInstall(true, true); }, // instala sin preguntas y vuelve a abrir
  };
}
module.exports = { create };
