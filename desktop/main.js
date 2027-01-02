// App de escritorio de TFT Builder: el builder completo en una ventana y un overlay siempre visible.
// El overlay son cuatro ventanas comunes (ítems abajo a la izquierda, tablero y menús abajo a la derecha, progreso arriba al medio y, en Double Up, la comp del compañero al lado de la catapulta) encima del juego: no toca el juego, no lee su memoria ni la partida.
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, protocol, net, screen, shell, nativeImage, Notification, clipboard } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { limpiar } = require('./comps');
const tft = require('./tft'), update = require('./update');

const SITIO = path.join(__dirname, 'sitio');
const COMPS_URL = 'https://franherradaspiller.github.io/tft-builder/data/comps19.js'; // se renueva todos los días
const KEY_SHOW = 'CommandOrControl+Shift+O', KEY_LOCK = 'CommandOrControl+Shift+L';
let builder = null, tray = null, locked = false, quitting = false;
// El overlay sale cuando el jugador toca «Start match» (la app no sabe si hay partida: no lee el juego).
// Con TFT abierto y sin partida iniciada se ve solo ese botón, chiquito.
let playing = false, hidden = false, tftOpen = false;
// Solo se ve con la ventana de TFT adelante (pedido de Juan): con Alt+Tab se esconde y al volver está como quedó.
let inGame = false, stopFront = null;
let shown = false; // si corresponde mostrar algo ahora; la ventana de los ítems además se esconde si no tiene nada
const parts = []; // ventanas del overlay: { name, win, empty }
let up = null;
const HIDDEN = process.argv.includes('--hidden'); // así la abre Windows al iniciar, si se eligió que se abra con TFT

protocol.registerSchemesAsPrivileged([{ scheme: 'tft', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
// Identidad para Windows (avisos y menú Inicio). La copia de prueba lleva otra: Electron le crea un acceso directo «Electron»
// y, con la misma identidad, Windows muestra ese en el buscador en lugar de TFT Builder.
const AUMI = 'io.github.franherradaspiller.tftbuilder' + (app.isPackaged ? '' : '.pruebas');
app.setAppUserModelId(AUMI);
app.on('second-instance', (e, argv) => { if (!argv.includes('--hidden')) showBuilder(); });

const inData = f => path.join(app.getPath('userData'), f);
const readJson = f => { try { return JSON.parse(fs.readFileSync(inData(f), 'utf8')); } catch { return {}; } };

const settings = () => readJson('ajustes.json');
const saveSetting = o => fs.writeFileSync(inData('ajustes.json'), JSON.stringify({ ...settings(), ...o }));
function notify(body, onClick) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: 'TFT Builder', body, icon: path.join(SITIO, 'icons/app-192.png') });
  if (onClick) n.on('click', onClick);
  n.show();
}

// Notificaciones que se ven en Ajustes: las últimas 30, guardadas en la compu
const notices = () => { const a = readJson('avisos.json'); return Array.isArray(a) ? a : []; };
function saveNotices(a) { fs.writeFileSync(inData('avisos.json'), JSON.stringify(a.slice(0, 30))); sendState(); }
function addNotice(id, title, body, version) {
  const all = notices();
  if (!all.some(n => n.id === id)) saveNotices([{ id, title, body, version, at: Date.now(), read: false }, ...all]);
}
function sendState() {
  if (!builder) return;
  const s = settings();
  builder.webContents.send('estado', { version: app.getVersion(), updates: !!up, notices: notices(), settings: { abrirConTft: !!s.abrirConTft, avisosWindows: s.avisosWindows !== false, pantallaCompleta: fullWanted(), locked } });
}
// Si falta el acceso directo del menú Inicio, el buscador de Windows no encuentra la app: lo vuelve a crear
function startMenuLink() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const link = path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu/Programs/TFT Builder.lnk');
  try { if (!fs.existsSync(link)) shell.writeShortcutLink(link, 'create', { target: process.execPath, cwd: path.dirname(process.execPath), description: 'TFT Builder', icon: process.execPath, iconIndex: 0, appUserModelId: AUMI }); } catch { /* sin permiso */ }
}
// La primera vez que abre una versión nueva deja anotado que se actualizó (y repara el acceso directo una sola vez, por si lo borraron a propósito)
function noteVersion() {
  const v = app.getVersion(), before = settings().ultimaVersion;
  if (before === v) return;
  saveSetting({ ultimaVersion: v });
  startMenuLink();
  if (before) addNotice('instalada-' + v, `Updated to ${v}`, `You had ${before}.`);
}

// Comps del día: baja el archivo del sitio publicado y lo guarda. Sin internet quedan las últimas.
async function updateComps() {
  try {
    const r = await net.fetch(COMPS_URL, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
    const js = r.ok && limpiar(await r.text());
    if (!js) return;
    const file = inData('comps19.js'), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (old === js) return;
    fs.writeFileSync(file, js);
    if (old) addNotice('comps-' + Date.now(), 'New comps', builder ? 'The tier list changed. Close this window and open it again to see it.' : 'The tier list was updated with the latest comps.');
  } catch { /* sin conexión */ }
}

function serve(req) {
  const p = decodeURIComponent(new URL(req.url).pathname);
  if (p === '/data/comps19.js' && fs.existsSync(inData('comps19.js'))) return net.fetch(pathToFileURL(inData('comps19.js')).href);
  const file = path.normalize(path.join(SITIO, p === '/' ? 'index.html' : p));
  if (!file.startsWith(SITIO + path.sep) || !fs.existsSync(file)) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(file).href);
}

const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false };
app.on('web-contents-created', (e, wc) => {
  wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (ev, url) => { if (!url.startsWith('tft://')) { ev.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
});

// Pantalla completa sin bordes (pedido de Juan); en Ajustes, o con F11, se pasa a una ventana común, que arranca maximizada
const fullWanted = () => settings().pantallaCompleta !== false;
function setFull(on) {
  saveSetting({ pantallaCompleta: on }); sendState();
  if (!builder) return;
  builder.setFullScreen(on);
  if (!on) builder.maximize();
}
function showBuilder() {
  if (builder) { if (builder.isMinimized()) builder.restore(); builder.show(); builder.focus(); return; }
  builder = new BrowserWindow({ width: 1400, height: 900, minWidth: 420, autoHideMenuBar: true, backgroundColor: '#161719', fullscreen: fullWanted(), icon: path.join(SITIO, 'icons/app-192.png'), webPreferences: web });
  if (!fullWanted()) builder.maximize();
  builder.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { e.preventDefault(); setFull(!fullWanted()); } });
  builder.loadURL('tft://app/index.html');
  builder.webContents.on('did-finish-load', () => { sendUpdate(); builder.webContents.send('match', playing); });
  builder.on('closed', () => {
    builder = null;
    if (quitting || settings().avisoBandeja) return;
    saveSetting({ avisoBandeja: true });
    notify('Still running in the background. Use the icon next to the clock to open it or quit.');
  });
}

// Lugar fijo de cada panel (pedido de Juan: no se arrastran), medido sobre capturas de TFT para tocar solo el fondo.
function corner(place, width, height) {
  const d = screen.getPrimaryDisplay().bounds, s = Math.min(d.width / 1920, d.height / 1080), px = n => Math.round(n * s);
  // «Start match» va en la fila de íconos de TFT, a su izquierda (lo eligió Juan): libre en el menú, en el lobby y en la partida,
  // entre la barra de rondas (termina en 1157) y los íconos (empiezan en 1521)
  if (place === 'top' && !playing) return startSpot(d, px, width, height);
  // el progreso va justo debajo de la barra de rondas de TFT, que termina a 55 px en una pantalla de 1920x1080
  if (place === 'top') return barSpot(d, px, width, height);
  // la catapulta de Double Up es el último lugar de la banca: el panel va a su derecha, arriba del tablero, entre la banca y los nombres
  if (place === 'cannon') return { x: d.x + d.width - px(415), y: d.y + d.height - px(249) - height, width, height };
  // el tablero va entre la tienda (termina en 1495) y la esquina del marco de los jugadores
  return { x: place === 'right' ? d.x + d.width - width - px(20) : d.x + px(3), y: d.y + d.height - height - px(3), width, height };
}
const startSpot = (d, px, width, height) => ({ x: d.x + d.width - px(420) - width, y: d.y + px(27) - Math.round(Math.min(height, px(35)) / 2), width, height });
const barSpot = (d, px, width, height) => ({ x: d.x + Math.round((d.width - width) / 2), y: d.y + px(59), width, height });
// «Start match» se transforma en la barra de rondas (y al revés): mientras dura, la ventana ocupa el lugar de los dos y los clics siguen de largo.
// Devuelve ese tamaño; termina cuando la página avisa su tamaño final.
function morphPart(part, pw, ph, bw, bh) {
  const d = screen.getPrimaryDisplay().bounds, s = Math.min(d.width / 1920, d.height / 1080), px = n => Math.round(n * s);
  const a = startSpot(d, px, pw, ph), b = barSpot(d, px, bw, bh), x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  const all = { x, y, width: Math.max(a.x + pw, b.x + bw) - x, height: Math.max(a.y + ph, b.y + bh) - y };
  part.morph = true; mouse(); part.win.setBounds(all);
  return { width: all.width, height: all.height };
}
function createPart(name, width, height, place) {
  const b = corner(place, width, height);
  const win = new BrowserWindow({
    ...b, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false,
    focusable: false,   // tocarlo no le saca el foco al juego
    webPreferences: { ...web, backgroundThrottling: false },
  });
  const part = { name, win, empty: true, on: false, corner: place, want: b }; // vacía hasta que la página avisa su tamaño
  setAnchor(part);
  parts.push(part);
  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadURL(`tft://app/overlay.html?p=${name}`);
  win.webContents.on('did-finish-load', () => win.webContents.send('locked', locked));
  win.on('close', e => { if (!quitting) { e.preventDefault(); setMatch(false); } });
  win.on('closed', () => { parts.splice(parts.indexOf(part), 1); });
}
function createOverlay() {
  createPart('items', 254, 170, 'left');
  createPart('tablero', 407, 250, 'right');
  createPart('progreso', 511, 35, 'top');
  createPart('duo', 151, 160, 'cannon');
  tft.watch(onTft);
}
// La ventana cuelga del borde más cercano a la orilla de la pantalla: abajo crece hacia arriba
function setAnchor(part) {
  const o = part.win.getBounds(), { bounds: d } = screen.getDisplayMatching(o);
  part.right = o.x + o.width / 2 > d.x + d.width / 2; part.bottom = o.y + o.height / 2 > d.y + d.height / 2;
  part.win.webContents.send('anchor', part.right, part.bottom);
}
// La página hace la animación de aparecer y de irse; la ventana se esconde cuando termina
function showPart(part, fast = false) {
  const { win, empty } = part, on = shown && !empty;
  if (on === part.on) return;
  part.on = on; clearTimeout(part.timer);
  if (empty) return win.hide();
  if (on) { put(part, part.want.width, part.want.height); win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); win.webContents.send('anchor', part.right, part.bottom); }
  else if (fast) win.hide(); // se cambió de ventana: se va al instante
  else part.timer = setTimeout(() => { if (!win.isDestroyed()) win.hide(); }, 430);
  win.webContents.send('visible', on);
}
function refresh(fast = false) { shown = tftOpen && inGame && (!playing || !hidden); parts.forEach(p => showPart(p, fast)); mouse(); menu(); }
// El ayudante que dice qué ventana está al frente corre solo mientras TFT está abierto
function watchFront(on) {
  if (stopFront) { stopFront(); stopFront = null; }
  inGame = false;
  if (on) stopFront = tft.front(name => {
    // al escribir en el buscador la ventana al frente es la del overlay: sigue siendo la partida
    const now = name === null || /^TFTClient/i.test(name) || parts.some(p => p.typing && p.win.isFocused());
    if (now === inGame) return;
    inGame = now; refresh(!now);
  });
}
function sendMatch() { [builder, ...parts.map(p => p.win)].forEach(w => w && w.webContents.send('match', playing)); }
function setMatch(on) {
  const gone = !on && !tftOpen;
  playing = on; hidden = false;
  // si no queda nada a la vista, el contenido cambia recién cuando terminó de irse
  if (gone) { refresh(); if (builder) builder.webContents.send('match', false); setTimeout(() => { if (!playing) sendMatch(); }, 450); }
  else { sendMatch(); refresh(); }
}
function onTft(open) {
  // al terminar de jugar es buen momento para actualizar: se recuerda una sola vez
  if (!open && tftOpen && !reminded && up && up.state.status === 'available') { reminded = true; notifyUpdate(); }
  tftOpen = open; watchFront(open); if (!open && playing) setMatch(false); else refresh(); }
const mouse = () => parts.forEach(({ win, morph }) => win.setIgnoreMouseEvents(!!morph || (locked && playing))); // el botón de iniciar siempre se puede tocar
function setLocked(on) {
  locked = on;
  mouse(); parts.forEach(({ win }) => win.webContents.send('locked', on));
  menu(); sendState();
}
// Para escribir en el buscador la ventana tiene que tomar el teclado. Al terminar se lo devuelve al juego:
// deja de estar encima de todo un instante, para que la ventana que sigue sea la que estaba usando el jugador.
function typing(part, on) {
  const { win } = part;
  if (on) {
    win.setFocusable(true); win.setSkipTaskbar(true); win.setAlwaysOnTop(true, 'screen-saver');
    win.focus(); win.webContents.focus();
  } else {
    // setFocusable(false) ya le pasa el teclado a la ventana que sigue: sumarle blur() lo pasaría dos veces
    win.setAlwaysOnTop(false); win.setFocusable(false); win.setAlwaysOnTop(true, 'screen-saver');
  }
}
function put(part, width, height) {
  const o = part.win.getBounds(); part.want = corner(part.corner, width, height);
  if (['x', 'y', 'width', 'height'].some(k => o[k] !== part.want[k])) part.win.setBounds(part.want);
}
function resizePart(part, w, h) {
  if (part.morph) { part.morph = false; mouse(); }
  part.empty = !w || !h;
  if (!part.empty) {
    put(part, Math.min(1600, Math.max(60, Math.round(w))), Math.min(1400, Math.max(34, Math.round(h))));
  }
  showPart(part);
}
// Abrirse con TFT: la app arranca con Windows sin mostrar nada; el botón de iniciar partida aparece cuando se abre el juego
function openWithTft(on) {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] });
}
function setOpenWithTft(on) { saveSetting({ abrirConTft: on }); openWithTft(on); menu(); sendState(); }

function sendUpdate() { if (builder && up) builder.webContents.send('update', { ...up.state, current: app.getVersion() }); }
let announced = null, asked = false, reminded = false;
// Con la ventana adelante alcanza con el cartel de adentro; si no, avisa Windows. En partida espera a que se cierre TFT.
const inFront = () => !!builder && builder.isFocused();
const notifyUpdate = () => { if (!inFront() && settings().avisosWindows !== false) notify(`Version ${up.state.version} is available. Click to update.`, () => { showBuilder(); updateClick(); }); };
function onUpdate(st) {
  if (st.status === 'available' && announced !== st.version) {
    announced = st.version;
    addNotice('version-' + st.version, `Version ${st.version} is out`, 'It takes a moment and keeps your comps.', st.version);
    if (!playing) notifyUpdate();
  }
  if (asked && !inFront() && st.status === 'none') notify(`You have the latest version (${app.getVersion()}).`);
  if (asked && !inFront() && st.status === 'error') notify('Could not update. Check your connection and try again later.');
  if (['none', 'error', 'available'].includes(st.status)) asked = false;
  sendUpdate(); menu();
}
function updateClick() {
  if (!up) return;
  const s = up.state.status;
  if (s === 'available') { asked = true; up.download(); }
  else if (s === 'ready') { quitting = true; up.install(); }
  else if (s !== 'downloading' && s !== 'checking') { asked = true; up.check(); }
}
function updateLabel() {
  const st = up ? up.state : { status: 'idle' };
  return { available: `Update to ${st.version}`, downloading: `Downloading update… ${st.percent}%`, ready: 'Restart to update', checking: 'Checking for updates…' }[st.status] || 'Check for updates';
}

// El atajo inicia la partida; con la partida iniciada, esconde y muestra sin borrar las marcas
const toggle = () => { if (!playing) setMatch(true); else { hidden = !hidden; refresh(); } };

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Open builder', click: showBuilder },
    { label: playing ? 'End match' : 'Start match', click: () => setMatch(!playing) },
    { label: 'Show overlay', type: 'checkbox', checked: playing && !hidden, enabled: playing, accelerator: KEY_SHOW, click: toggle },
    { label: 'Clicks go through overlay', type: 'checkbox', checked: locked, accelerator: KEY_LOCK, click: () => setLocked(!locked) },
    { type: 'separator' },
    { label: 'Open only with TFT', type: 'checkbox', checked: !!settings().abrirConTft, click: i => setOpenWithTft(i.checked) },
    { label: updateLabel(), enabled: !!up && !['downloading', 'checking'].includes(up.state.status), click: updateClick },
    { label: `Version ${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
}
function menu() { if (tray) tray.setContextMenu(buildMenu()); }

// Electron no trae prompt(): ventanita propia. Va por file:// para que corra en otro proceso que el builder,
// que queda esperando la respuesta.
ipcMain.on('prompt', (e, msg, value) => {
  const parent = BrowserWindow.fromWebContents(e.sender);
  const w = new BrowserWindow({ parent, modal: true, width: 420, height: 190, resizable: false, minimizable: false, maximizable: false, autoHideMenuBar: true, title: 'TFT Builder', backgroundColor: '#151922',
    webPreferences: { preload: path.join(__dirname, 'prompt-preload.js'), contextIsolation: true, sandbox: true } });
  let answer = null;
  w.webContents.ipc.on('answer', (ev, v) => { answer = typeof v === 'string' ? v : null; w.close(); });
  w.on('closed', () => { e.returnValue = answer; });
  w.loadFile(path.join(__dirname, 'prompt.html')).then(() => w.webContents.send('ask', msg, value));
});

ipcMain.on('overlay', (e, what) => {
  if (what === 'match') setMatch(!playing);
  else if (what === 'lock') setLocked(!locked);
  else if (what === 'update') updateClick();
});
// Perfil del jugador: va en su propio archivo junto a los ajustes, que las actualizaciones no tocan.
// Se escribe aparte y se cambia de nombre, así un corte a mitad de camino no lo rompe.
ipcMain.on('perfil', e => { try { e.returnValue = fs.readFileSync(inData('perfil.json'), 'utf8'); } catch { e.returnValue = null; } });
function saveProfile(json) {
  if (typeof json !== 'string' || json.length > 2000) return false;
  try { JSON.parse(json); fs.writeFileSync(inData('perfil.json.tmp'), json); fs.renameSync(inData('perfil.json.tmp'), inData('perfil.json')); return true; } catch { return false; } // sin espacio o sin permiso
}
// returnValue se asigna una sola vez: la primera ya manda la respuesta
ipcMain.on('perfil-guardar', (e, json) => { e.returnValue = !!builder && e.sender === builder.webContents && saveProfile(json); });
ipcMain.on('ventana', (e, what) => {
  if (!builder || e.sender !== builder.webContents) return;
  if (what === 'min') builder.minimize(); else if (what === 'close') builder.close();
});
ipcMain.on('ajustes-listo', () => { sendState(); sendUpdate(); });
ipcMain.on('ajuste', (e, name, on) => {
  if (!builder || e.sender !== builder.webContents) return;
  if (name === 'abrirConTft') setOpenWithTft(on);
  else if (name === 'avisosWindows') { saveSetting({ avisosWindows: on }); sendState(); }
  else if (name === 'pantallaCompleta') setFull(on);
  else if (name === 'locked') setLocked(on);
  else if (name === 'read') saveNotices(notices().map(n => ({ ...n, read: true })));
  else if (name === 'clear') saveNotices([]);
  else if (name === 'quit') app.quit();
});
// «Import» del overlay: deja el código de equipo en el portapapeles y el jugador lo pega en el Team Planner. No toca el juego.
// Lo copia la app porque la ventana del overlay no toma el foco, y sin foco el navegador no deja copiar.
// Según la versión de Electron, el portapapeles contesta enseguida o con una promesa: await sirve para las dos.
ipcMain.handle('copiar-codigo', async (e, code) => {
  if (!/^02[0-9a-f]{30}TFTSet\d+$/.test(code)) return false;
  try { await clipboard.writeText(code); return await clipboard.readText() === code; } catch { return false; }
});
ipcMain.on('overlay-typing', (e, on) => {
  const part = parts.find(p => p.win.webContents === e.sender);
  if (part && part.typing !== !!on) typing(part, part.typing = !!on);
});
ipcMain.handle('overlay-morph', (e, ...n) => {
  const part = parts.find(p => p.win.webContents === e.sender);
  return part && part.corner === 'top' && n.length === 4 && n.every(v => Number.isFinite(v) && v > 0 && v < 1600) ? morphPart(part, ...n.map(Math.round)) : null;
});
ipcMain.on('overlay-size', (e, w, h) => {
  const part = parts.find(p => p.win.webContents === e.sender);
  if (part && Number.isFinite(w) && Number.isFinite(h)) resizePart(part, w, h);
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});   // queda en la bandeja hasta elegir Quit
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (stopFront) stopFront(); });
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  protocol.handle('tft', serve);
  // con internet lenta no se espera: se abre con las últimas comps guardadas
  await Promise.race([updateComps(), new Promise(ok => setTimeout(ok, 2500))]);
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(SITIO, 'icons/app-192.png')).resize({ width: 16, height: 16, quality: 'best' }));
    tray.setToolTip('TFT Builder');
    tray.on('click', showBuilder);
  } catch { /* sin bandeja */ }
  noteVersion();
  if (!app.isPackaged && process.env.TFT_SIMULAR) up = update.create(require('./pruebas/simular'), onUpdate);
  if (app.isPackaged && process.platform === 'win32') up = update.create(require('electron-updater').autoUpdater, onUpdate);
  if (!HIDDEN) showBuilder();
  createOverlay();
  if (settings().abrirConTft) openWithTft(true);
  const ok = [globalShortcut.register(KEY_SHOW, toggle), globalShortcut.register(KEY_LOCK, () => setLocked(!locked))];
  if (ok.includes(false)) notify('Another program is using ' + (ok[0] ? 'Ctrl+Shift+L' : 'Ctrl+Shift+O') + '. Use the TFT Builder icon next to the clock instead.');
  menu();
  // si la app queda abierta varios días, las comps nuevas aparecen al reabrir las ventanas
  setInterval(updateComps, 6 * 3600e3);
  if (up) { setTimeout(() => up.check(), 1500); setInterval(() => up.check(), 6 * 3600e3); }
});
