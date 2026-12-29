const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('eazibillDesktop', {
  isElectron: true,
  platform: process.platform,
});
