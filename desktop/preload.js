const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tftApp', {
  match: () => ipcRenderer.send('overlay', 'match'), // iniciar o terminar la partida
  onMatch: fn => ipcRenderer.on('match', (e, on) => fn(!!on)),
  // pantalla de ajustes: pedir el estado, cambiar una opción y enterarse de los cambios
  ready: () => ipcRenderer.send('ajustes-listo'),
  set: (name, value) => ipcRenderer.send('ajuste', String(name), !!value),
  onState: fn => ipcRenderer.on('estado', (e, st) => fn(st)),
  update: () => ipcRenderer.send('overlay', 'update'),
  onUpdate: fn => ipcRenderer.on('update', (e, st) => fn(st)),
  lock: () => ipcRenderer.send('overlay', 'lock'),
  prompt: (msg, value) => ipcRenderer.sendSync('prompt', String(msg ?? ''), String(value ?? '')),
  size: (w, h) => ipcRenderer.send('overlay-size', w, h),
  typing: on => ipcRenderer.send('overlay-typing', !!on), // tomar o soltar el teclado para el buscador
  onVisible: fn => ipcRenderer.on('visible', (e, on) => fn(!!on)),
  onAnchor: fn => ipcRenderer.on('anchor', (e, right, bottom) => fn(!!right, !!bottom)),
  onLock: fn => ipcRenderer.on('locked', (e, on) => fn(!!on)),
});
