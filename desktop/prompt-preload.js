const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ask', {
  on: fn => ipcRenderer.on('ask', (e, msg, value) => fn(msg, value)),
  answer: v => ipcRenderer.send('answer', v),
});
