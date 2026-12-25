import { app, BrowserWindow, Menu, shell } from 'electron'
import { fileURLToPath } from 'node:url'
import { pickDevice, VID } from './pick-device.mjs'

const page = fileURLToPath(new URL('../dist/index.html', import.meta.url))
const icon = fileURLToPath(new URL('../build/icon.png', import.meta.url))

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 850,
    minWidth: 480,
    minHeight: 600,
    title: 'Configurador 8BitDo Ultimate 2',
    icon,
  })
  const { session } = win.webContents

  session.on('select-hid-device', (event, details, callback) => {
    event.preventDefault()
    callback(pickDevice(details.deviceList))
  })
  session.setPermissionCheckHandler((_wc, permission) => permission === 'hid')
  session.setDevicePermissionHandler(({ deviceType, device }) => deviceType === 'hid' && device.vendorId === VID)

  // o app é uma página só: links externos vão para o navegador do sistema
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())

  win.loadFile(page)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    createWindow()
  })
  app.on('window-all-closed', () => app.quit())
}
