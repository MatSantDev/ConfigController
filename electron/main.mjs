import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron'
import { backupPath, discardOld, prune } from './backups.mjs'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDpadStick } from './dpad-stick.mjs'
import { createBatteryWarning } from './game-battery.mjs'
import { createGameWatcher, listProcesses } from './games.mjs'
import { createHidHide } from './hidhide.mjs'
import { createPlayLog } from './play-log.mjs'
import { pickDevice, VID } from './pick-device.mjs'
import { folderGames, manualGame, storeGames } from './scan.mjs'
import { hiddenStart } from './startup.mjs'
import { createTray } from './tray.mjs'
import { createUpdater, updateLabel } from './update.mjs'

const page = fileURLToPath(new URL('../dist/index.html', import.meta.url))
const icon = fileURLToPath(new URL('../build/icon.png', import.meta.url))
const preload = fileURLToPath(new URL('./preload.cjs', import.meta.url))
const GAMES_EVERY_MS = 5_000
const backups = () => join(app.getPath('userData'), 'backups')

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
    enabled: ['idle', 'ready'].includes(state.status),
    click: () => {
      if (state.status === 'ready') installUpdate()
      else updater.check()
    },
  }]
}

// o mesmo acesso ao controle e o mesmo backup valem para a janela e para as ocultas (bateria e perfil do jogo),
// que podem ser as primeiras quando o app inicia com o Windows
function allowController({ webContents: { session } }) {
  session.removeAllListeners('select-hid-device')
  session.on('select-hid-device', (event, details, callback) => {
    event.preventDefault()
    callback(pickDevice(details.deviceList))
  })
  session.setPermissionCheckHandler((_wc, permission) => permission === 'hid')
  session.setDevicePermissionHandler(({ deviceType, device }) => deviceType === 'hid' && device.vendorId === VID)
  // a sessão é uma só para todas as janelas: sem limpar, cada reabertura somaria outro ouvinte
  session.removeAllListeners('will-download')
  // o backup automático vai direto para a pasta do app: com a janela "salvar como" daria para cancelar e gravar sem cópia
  session.on('will-download', (_event, item) => {
    const name = item.getFilename()
    if (!name.includes('antes-de-gravar')) return
    item.setSavePath(backupPath(backups(), name))
    item.once('done', () => prune(backups()))
  })
}

async function openWindow() {
  if (!main) {
    // o app pode ter ficado horas na bandeja: procura de novo ao ser aberto
    updater?.checkQuietly()
    // o controle não atende duas janelas ao mesmo tempo
    await tray.idle()
    if (main) return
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
    webPreferences: { preload },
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

// pedidos da aba Jogos
function answerGamesTab() {
  const pick = async (options) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(main, options)
    return canceled ? null : filePaths[0]
  }
  ipcMain.handle('scan-stores', () => storeGames())
  ipcMain.handle('scan-folder', async () => {
    const dir = await pick({ properties: ['openDirectory'] })
    return dir ? folderGames(dir) : null
  })
  ipcMain.handle('pick-exe', async () => {
    const path = await pick({ properties: ['openFile'], filters: [{ name: 'Programas', extensions: ['exe'] }] })
    return path ? manualGame(path) : null
  })
  ipcMain.handle('running', () => listProcesses())
  ipcMain.handle('icon', async (_event, path) => {
    if (typeof path !== 'string' || !/\.exe$/i.test(path) || !existsSync(path)) return null
    return (await app.getFileIcon(path, { size: 'large' })).toDataURL()
  })
}

// com a janela aberta quem fala com o controle é ela
function ask(script) {
  if (!main) return tray.runHidden('jogo', script, 60_000)
  const win = main
  // fechada no meio, a chamada pode nunca responder: a vigia ficaria parada para sempre
  return new Promise((resolve, reject) => {
    const gone = () => resolve(null)
    win.once('closed', gone)
    win.webContents.executeJavaScript(script, true).then(resolve, reject).finally(() => win.off('closed', gone))
  })
}

// os nomes vêm da tela; guardados aqui para continuar vigiando com a janela fechada
function watchGames(onVirtual) {
  const file = join(app.getPath('userData'), 'jogos.json')
  let names = []
  try {
    names = JSON.parse(readFileSync(file, 'utf8')).filter((name) => typeof name === 'string')
  } catch {}
  ipcMain.on('games', (_event, list) => {
    if (!Array.isArray(list)) return
    names = list.filter((name) => typeof name === 'string')
    writeFileSync(file, JSON.stringify(names))
  })
  const diary = createPlayLog({ file: join(app.getPath('userData'), 'diario.json'), runs: () => tray.battery().runs })
  ipcMain.handle('diary', () => diary.list())
  app.on('before-quit', diary.flush)
  const lowBattery = createBatteryWarning({ estimate: () => tray.battery().now, sessions: diary.list, notify: (title, content) => tray.notify(title, content) })
  const watcher = createGameWatcher({
    onVirtual,
    onSeen: (games) => {
      diary.seen(games)
      lowBattery(games)
    },
    names: () => names,
    processes: listProcesses,
    notify: (title, content) => tray.notify(title, content),
    apply: (exe, needsBackup) => ask(`window.applyGame?.(${JSON.stringify(exe)}, ${needsBackup}) ?? null`),
    restore: (slot) => ask(`window.restoreProfile?.(${Number(slot)}) ?? null`),
  })
  setInterval(() => void watcher.tick(), GAMES_EVERY_MS)
}

// direcional como analógico esquerdo: a ponte em C# e o HidHide
function dpadStick() {
  const cli = join(process.env.ProgramFiles ?? '', 'Nefarius Software Solutions', 'HidHide', 'x64', 'HidHideCLI.exe')
  const bridge = app.isPackaged
    ? join(process.resourcesPath, 'bridge', 'bridge.exe')
    : fileURLToPath(new URL('../build/bridge/bridge.exe', import.meta.url))
  const run = (file, args) => execFileSync(file, args, { encoding: 'utf8', windowsHide: true, timeout: 10_000 })
  const dpad = createDpadStick({
    file: join(app.getPath('userData'), 'direcional.json'),
    hidhide: createHidHide({ cli, stateFile: join(app.getPath('userData'), 'escondido.json'), run }),
    spawn,
    bridge,
    cli,
    appExe: process.execPath,
    vigem: () => existsSync(join(process.env.SystemRoot ?? '', 'System32', 'drivers', 'ViGEmBus.sys')),
    onChange: () => tray.render(),
    onReconnect: () => tray.notify('Religue o controle', 'Desligue e ligue o controle uma vez: o jogo está vendo o virtual como jogador 2.'),
    onIgnored: () => tray.notify('Controle virtual desligado', 'O perfil do jogo pede ajustes do controle virtual. Ligue a chave para usá-los.'),
  })
  ipcMain.handle('tune-virtual', (_event, patch) => dpad.tune(patch))
  ipcMain.handle('virtual-axes', () => dpad.axes())
  ipcMain.handle('dpad-stick', () => dpad.state())
  ipcMain.handle('set-dpad-stick', (_event, on) => dpad.set(on))
  // saindo, o controle volta antes de o processo morrer
  app.on('will-quit', dpad.stop)
  return dpad
}

// tela simples, a placa de vídeo não faz falta: sem ela o app parado usa cerca de metade da memória
app.disableHardwareAcceleration()

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', (_event, argv) => {
    if (app.isReady() && !hiddenStart(argv)) openWindow()
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    let dpad = null
    const extras = () => [
      ...(dpad ? [{ label: 'Controle virtual', type: 'checkbox', checked: dpad.state().on, click: (item) => dpad.set(item.checked) }] : []),
      {
        label: 'Abrir pasta dos backups',
        click: () => {
          mkdirSync(backups(), { recursive: true })
          shell.openPath(backups())
        },
      },
    ]
    tray = createTray({ icon, page, mainWindow: () => main, openWindow, prepare: allowController, updates: updateItems, extras })
    mkdirSync(backups(), { recursive: true })
    discardOld(app.getPath('downloads'), join(backups(), '.downloads-limpo'), (path) => shell.trashItem(path))
    if (process.platform === 'win32') {
      dpad = dpadStick()
      dpad.start()
      tray.render()
    }
    if (app.isPackaged) {
      updater = createUpdater({ onChange: () => tray.render(), notify: (title, content) => tray.notify(title, content) })
      tray.render()
    }
    if (!hiddenStart(process.argv)) createWindow()
    watchGames((virtual) => dpad?.game(virtual))
    answerGamesTab()
    ipcMain.handle('battery', () => tray.battery())
  })
  // sem isto o Electron encerra ao fechar a última janela; quem decide é o 'closed' da janela
  app.on('window-all-closed', () => {})
}
