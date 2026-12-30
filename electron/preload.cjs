// A única ponte com o processo principal: a aba Jogos, o diário, o histórico da bateria e o direcional
// como analógico.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  setGames: (names) => ipcRenderer.send('games', names),
  scanStores: () => ipcRenderer.invoke('scan-stores'),
  scanFolder: () => ipcRenderer.invoke('scan-folder'),
  pickExe: () => ipcRenderer.invoke('pick-exe'),
  icon: (path) => ipcRenderer.invoke('icon', path),
  running: () => ipcRenderer.invoke('running'),
  dpadStick: () => ipcRenderer.invoke('dpad-stick'),
  setDpadStick: (on) => ipcRenderer.invoke('set-dpad-stick', on),
  tuneVirtual: (patch) => ipcRenderer.invoke('tune-virtual', patch),
  virtualAxes: () => ipcRenderer.invoke('virtual-axes'),
  battery: () => ipcRenderer.invoke('battery'),
  diary: () => ipcRenderer.invoke('diary'),
})
