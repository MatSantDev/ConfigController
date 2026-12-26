// A única ponte com o processo principal: a aba Jogos, o diário e o histórico da bateria.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  setGames: (names) => ipcRenderer.send('games', names),
  scanStores: () => ipcRenderer.invoke('scan-stores'),
  scanFolder: () => ipcRenderer.invoke('scan-folder'),
  pickExe: () => ipcRenderer.invoke('pick-exe'),
  icon: (path) => ipcRenderer.invoke('icon', path),
  running: () => ipcRenderer.invoke('running'),
  battery: () => ipcRenderer.invoke('battery'),
  diary: () => ipcRenderer.invoke('diary'),
})
