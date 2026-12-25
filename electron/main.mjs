import { app, BrowserWindow, Menu, dialog, shell } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { freePath } from './free-path.mjs'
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

  // o backup automático vai direto para Downloads: com a janela "salvar como" daria para cancelar e gravar sem cópia
  session.on('will-download', (_event, item) => {
    const name = item.getFilename()
    if (name.includes('antes-de-gravar')) item.setSavePath(freePath(join(app.getPath('downloads'), name), existsSync))
  })

  // sem isto o Electron cancela o fechamento em silêncio quando há alterações não gravadas
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      message: 'Há alterações que não foram gravadas no controle.',
      buttons: ['Fechar sem gravar', 'Voltar'],
      defaultId: 1,
      cancelId: 1,
    })
    if (choice === 0) event.preventDefault()
  })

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
