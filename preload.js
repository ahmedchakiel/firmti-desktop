const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('firmtiDesktop', {
  retry: () => ipcRenderer.invoke('retry-load'),
});
