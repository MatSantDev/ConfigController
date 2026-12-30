// Ícone perto do relógio. Com a janela fechada não sobra página nenhuma: de tempos em tempos abre
// uma oculta, lê a bateria e fecha, para o app parado gastar o mínimo de memória e processador.
import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { batteryLabel, lowWarning } from './battery.mjs'
import { addReading, estimate, fullWarning, uses } from './battery-history.mjs'
import { setStartup, startsWithWindows } from './startup.mjs'

const OPEN_EVERY_MS = 30_000
const CLOSED_EVERY_MS = 5 * 60_000
const FIRST_READ_MS = 3_000
const READ_LIMIT_MS = 15_000

export function createTray({ icon, page, mainWindow, openWindow, prepare, updates = () => [], extras = () => [] }) {
  const settings = join(app.getPath('userData'), 'bandeja.json')
  let keep = true
  try {
    keep = JSON.parse(readFileSync(settings, 'utf8')).keep !== false
  } catch {}
  let level = null
  let warned = false
  let fullWarned = false
  const log = join(app.getPath('userData'), 'bateria.json')
  let runs = []
  try {
    const saved = JSON.parse(readFileSync(log, 'utf8'))
    if (Array.isArray(saved)) runs = saved
  } catch {}
  const now = () => estimate(runs, Date.now())
  const label = () => batteryLabel(level, level === null ? undefined : now())
  // uma janela oculta por vez: a leitura da bateria cede o lugar à gravação do perfil de um jogo
  let reader = null
  let writing = null
  let timer

  const tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }))

  function render() {
    tray.setToolTip(`Configurador Ultimate 2\n${label()}`)
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: label(), enabled: false },
      { type: 'separator' },
      { label: 'Abrir', click: openWindow },
      {
        label: 'Continuar na bandeja ao fechar', type: 'checkbox', checked: keep,
        click: (item) => {
          keep = item.checked
          writeFileSync(settings, JSON.stringify({ keep }))
          // desligado com a janela já fechada: não há o que manter aberto
          if (!keep && !mainWindow()) app.quit()
        },
      },
      ...extras(),
      // fora do instalado, a entrada apontaria para o electron.exe do projeto
      ...(app.isPackaged ? [{
        label: 'Iniciar com o Windows', type: 'checkbox', checked: startsWithWindows(app),
        click: (item) => {
          setStartup(app, item.checked)
          // mostra o que o Windows aceitou de verdade
          render()
        },
      }] : []),
      ...updates(),
      { label: 'Sair', click: () => app.quit() },
    ]))
  }

  const notify = (title, content) => tray.displayBalloon({ title, content })

  function update(next) {
    level = next
    if (level !== null) {
      const t = Date.now()
      const full = fullWarning(runs, t, level, fullWarned)
      fullWarned = full.warned
      if (full.warn) notify('Bateria cheia', 'O controle chegou a 100%. Já pode tirar do cabo.')
      runs = addReading(runs, t, level)
      writeFileSync(log, JSON.stringify(runs))
    }
    const low = lowWarning(level, warned)
    warned = low.warned
    if (low.warn) notify('Bateria baixa', `O controle está com ${level}%.`)
    render()
  }

  function stopReading() {
    reader?.destroy()
    reader = null
  }

  async function inHidden(search, script, limitMs, keep) {
    const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
    keep?.(win)
    prepare(win)
    const limit = setTimeout(() => win.destroy(), limitMs)
    // destruída no meio, a chamada na página pode nunca responder: sem isto quem espera ficaria preso
    const gone = new Promise((resolve) => win.once('closed', () => resolve()))
    try {
      const run = win.loadFile(page, { search }).then(() => win.webContents.executeJavaScript(script, true))
      const value = await Promise.race([run, gone])
      return win.isDestroyed() ? undefined : value
    } finally {
      clearTimeout(limit)
      if (!win.isDestroyed()) win.destroy()
    }
  }

  async function readHidden() {
    if (reader || writing) return
    let own
    try {
      const value = await inHidden('bateria', 'window.readBattery()', READ_LIMIT_MS, (win) => { own = reader = win })
      if (value !== undefined) update(value)
    } catch {
      // fechada no meio: a próxima leitura tenta de novo
    }
    if (reader === own) reader = null
  }

  function runHidden(search, script, limitMs) {
    stopReading()
    const job = inHidden(search, script, limitMs)
    writing = job.catch(() => {}).finally(() => { writing = null })
    return job
  }

  async function tick() {
    clearTimeout(timer)
    const win = mainWindow()
    if (win) {
      // com a janela aberta quem fala com o controle é ela: aqui só copia o que ela já leu
      const value = await win.webContents.executeJavaScript('window.lastBattery ?? null').catch(() => null)
      update(value)
    } else await readHidden()
    clearTimeout(timer)
    timer = setTimeout(tick, mainWindow() ? OPEN_EVERY_MS : CLOSED_EVERY_MS)
  }

  tray.on('click', openWindow)
  render()
  timer = setTimeout(tick, FIRST_READ_MS)

  return {
    keeps: () => keep,
    battery: () => ({ runs, now: now(), uses: uses(runs).slice(-6) }),
    render,
    notify,
    runHidden,
    // uma gravação oculta em andamento termina antes de a janela abrir
    idle: () => writing ?? Promise.resolve(),
    windowOpened() {
      stopReading()
      clearTimeout(timer)
      timer = setTimeout(tick, FIRST_READ_MS)
    },
    windowClosed() {
      clearTimeout(timer)
      timer = setTimeout(tick, FIRST_READ_MS)
    },
  }
}
