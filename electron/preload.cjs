'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eldoretDesktop', {
  isElectron: true,
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('eldoret:toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('eldoret:is-fullscreen'),
  quit: () => ipcRenderer.invoke('eldoret:quit'),
});
