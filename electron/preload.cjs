// A única ponte com o processo principal, para a aba Jogos.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  setGames: (names) => ipcRenderer.send('games', names),
  scanStores: () => ipcRenderer.invoke('scan-stores'),
  scanFolder: () => ipcRenderer.invoke('scan-folder'),
  pickExe: () => ipcRenderer.invoke('pick-exe'),
  icon: (path) => ipcRenderer.invoke('icon', path),
  running: () => ipcRenderer.invoke('running'),
})
