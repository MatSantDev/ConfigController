// Ícone perto do relógio. Com a janela fechada não sobra página nenhuma: de tempos em tempos abre
// uma oculta, lê a bateria e fecha, para o app parado gastar o mínimo de memória e processador.
import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { batteryLabel, lowWarning } from './battery.mjs'

const OPEN_EVERY_MS = 30_000
const CLOSED_EVERY_MS = 5 * 60_000
const FIRST_READ_MS = 3_000
const READ_LIMIT_MS = 15_000

export function createTray({ icon, page, mainWindow, openWindow, prepare, updates = () => [] }) {
  const settings = join(app.getPath('userData'), 'bandeja.json')
  let keep = true
  try {
    keep = JSON.parse(readFileSync(settings, 'utf8')).keep !== false
  } catch {}
  let level = null
  let warned = false
  let reader = null
  let timer

  const tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }))

  function render() {
    tray.setToolTip(`Configurador Ultimate 2\n${batteryLabel(level)}`)
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: batteryLabel(level), enabled: false },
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
      ...updates(),
      { label: 'Sair', click: () => app.quit() },
    ]))
  }

  const notify = (title, content) => tray.displayBalloon({ title, content })

  function update(next) {
    level = next
    const low = lowWarning(level, warned)
    warned = low.warned
    if (low.warn) notify('Bateria baixa', `O controle está com ${level}%.`)
    render()
  }

  function stopReading() {
    reader?.destroy()
    reader = null
  }

  async function readHidden() {
    if (reader) return
    const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
    reader = win
    prepare(win)
    const limit = setTimeout(() => win.destroy(), READ_LIMIT_MS)
    win.once('closed', () => {
      clearTimeout(limit)
      if (reader === win) reader = null
    })
    try {
      await win.loadFile(page, { search: 'bateria' })
      const value = await win.webContents.executeJavaScript('window.readBattery()')
      if (!win.isDestroyed()) update(value)
    } catch {
      // fechada no meio: a próxima leitura tenta de novo
    }
    if (!win.isDestroyed()) win.destroy()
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
    render,
    notify,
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
