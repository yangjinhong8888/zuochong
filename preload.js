const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  moveTo: (x, y) => ipcRenderer.send('move-to', { x, y }),
  getWorkArea: () => ipcRenderer.invoke('get-work-area'),
  quit: () => ipcRenderer.send('quit-app'),
  // 设置持久化
  loadAvatar: () => ipcRenderer.invoke('load-avatar'),
  saveAvatar: (dataUrl) => ipcRenderer.invoke('save-avatar', dataUrl),
  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: (cfg) => ipcRenderer.invoke('save-config', cfg)
});
