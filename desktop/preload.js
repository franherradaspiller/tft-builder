const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tftApp', {
  toggle: () => ipcRenderer.send('overlay', 'toggle'),
  menu: () => ipcRenderer.send('overlay', 'menu'),
  update: () => ipcRenderer.send('overlay', 'update'),
  onUpdate: fn => ipcRenderer.on('update', (e, st) => fn(st)),
  hide: () => ipcRenderer.send('overlay', 'hide'),
  lock: () => ipcRenderer.send('overlay', 'lock'),
  prompt: (msg, value) => ipcRenderer.sendSync('prompt', String(msg ?? ''), String(value ?? '')),
  size: (w, h) => ipcRenderer.send('overlay-size', w, h),
  onLock: fn => ipcRenderer.on('locked', (e, on) => fn(!!on)),
});
