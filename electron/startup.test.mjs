import { hiddenStart, setStartup, startsWithWindows } from './startup.mjs'

// imita a lista de inicialização do Windows: gravar, ler e a pessoa desativar por fora
function fakeApp() {
  let item = null
  return {
    disable: () => { item.enabled = false },
    item: () => item,
    setLoginItemSettings: ({ openAtLogin, ...rest }) => { item = openAtLogin ? { enabled: true, ...rest } : null },
    getLoginItemSettings: () => ({ openAtLogin: !!item, executableWillLaunchAtLogin: !!item?.enabled }),
  }
}

it('liga e desliga a inicialização, abrindo só na bandeja', () => {
  const app = fakeApp()
  expect(startsWithWindows(app)).toBe(false)
  setStartup(app, true)
  expect(startsWithWindows(app)).toBe(true)
  expect(hiddenStart(['app.exe', ...app.item().args])).toBe(true)
  setStartup(app, false)
  expect(startsWithWindows(app)).toBe(false)
})

it('desativado pelo Windows aparece desligado', () => {
  const app = fakeApp()
  setStartup(app, true)
  app.disable()
  expect(startsWithWindows(app)).toBe(false)
})

it('aberto pela pessoa ou pelo instalador mostra a janela', () => {
  expect(hiddenStart(['app.exe'])).toBe(false)
  expect(hiddenStart(['app.exe', '--updated'])).toBe(false)
})
