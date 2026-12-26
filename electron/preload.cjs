// A única ponte com o processo principal: os nomes dos .exe que a bandeja deve vigiar.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', { setGames: (names) => ipcRenderer.send('games', names) })
