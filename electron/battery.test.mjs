import { batteryLabel, lowWarning } from './battery.mjs'

it('mostra o nível ou diz que não leu', () => {
  expect(batteryLabel(80)).toBe('Bateria: 80%')
  expect(batteryLabel(0)).toBe('Bateria: 0%')
  expect(batteryLabel(null)).toBe('Bateria: sem leitura')
})

it('avisa uma vez ao ficar baixa e só rearma depois de recarregar', () => {
  let warned = false
  const feed = (level) => {
    const r = lowWarning(level, warned)
    warned = r.warned
    return r.warn
  }
  expect([50, 20, 19, null, 25, 18, 80, 15].map(feed)).toEqual([false, true, false, false, false, false, false, true])
})
