import { app, BrowserWindow, Menu, dialog, shell } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { freePath } from './free-path.mjs'
import { pickDevice, VID } from './pick-device.mjs'
import { createTray } from './tray.mjs'
import { DOWNLOAD_PAGE, createUpdater, isPortable, updateLabel } from './update.mjs'

const page = fileURLToPath(new URL('../dist/index.html', import.meta.url))
const icon = fileURLToPath(new URL('../build/icon.png', import.meta.url))

let main = null
let tray = null
let updater = null
// esperando a janela fechar para instalar
let installing = false

// fecha a janela antes: com alterações não gravadas a pessoa ainda pode desistir
function installUpdate() {
  if (!main) return updater.install()
  installing = true
  main.close()
}

function updateItems() {
  if (!updater) return []
  const state = updater.state()
  return [{
    label: updateLabel(state),
    enabled: ['idle', 'ready', 'available'].includes(state.status),
    click: () => {
      if (state.status === 'ready') installUpdate()
      else if (state.status === 'available') shell.openExternal(DOWNLOAD_PAGE)
      else updater.check()
    },
  }]
}

// o mesmo acesso ao controle vale para a janela e para a leitura oculta da bateria
function allowController({ webContents: { session } }) {
  session.removeAllListeners('select-hid-device')
  session.on('select-hid-device', (event, details, callback) => {
    event.preventDefault()
    callback(pickDevice(details.deviceList))
  })
  session.setPermissionCheckHandler((_wc, permission) => permission === 'hid')
  session.setDevicePermissionHandler(({ deviceType, device }) => deviceType === 'hid' && device.vendorId === VID)
}

function openWindow() {
  if (!main) {
    // o app pode ter ficado horas na bandeja: procura de novo ao ser aberto
    updater?.checkQuietly()
    return createWindow()
  }
  if (main.isMinimized()) main.restore()
  main.focus()
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 850,
    minWidth: 480,
    minHeight: 600,
    title: 'Configurador 8BitDo Ultimate 2',
    icon,
  })
  main = win
  allowController(win)
  tray?.windowOpened()
  win.on('closed', () => {
    main = null
    if (installing) updater.install()
    else if (tray.keeps()) tray.windowClosed()
    else app.quit()
  })
  const { session } = win.webContents

  // a sessão é uma só para todas as janelas: sem limpar, cada reabertura somaria outro ouvinte
  session.removeAllListeners('will-download')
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
    else installing = false
  })

  // o app é uma página só: links externos vão para o navegador do sistema
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())

  win.loadFile(page)
}

// tela simples, a placa de vídeo não faz falta: sem ela o app parado usa cerca de metade da memória
app.disableHardwareAcceleration()

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (app.isReady()) openWindow()
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    tray = createTray({ icon, page, mainWindow: () => main, openWindow, prepare: allowController, updates: updateItems })
    if (app.isPackaged) {
      updater = createUpdater({ onChange: () => tray.render(), notify: (title, content) => tray.notify(title, content), portable: isPortable(process.env) })
      tray.render()
    }
    createWindow()
  })
  // sem isto o Electron encerra ao fechar a última janela; quem decide é o 'closed' da janela
  app.on('window-all-closed', () => {})
}
