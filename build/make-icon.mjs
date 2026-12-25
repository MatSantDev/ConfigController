// Gera build/icon.png a partir de build/icon.svg: npx electron build/make-icon.mjs
import { app, BrowserWindow } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync(new URL('./icon.svg', import.meta.url), 'utf8')
const out = new URL('./icon.png', import.meta.url)

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false })
  await win.loadURL('about:blank')
  const data = await win.webContents.executeJavaScript(`new Promise((ok, fail) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = 1024
      c.getContext('2d').drawImage(img, 0, 0, 1024, 1024)
      ok(c.toDataURL('image/png'))
    }
    img.onerror = fail
    img.src = ${JSON.stringify('data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'))}
  })`)
  writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'))
  app.quit()
})
