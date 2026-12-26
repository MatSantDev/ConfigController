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

it('acrescenta quanto falta ou que está carregando', () => {
  expect(batteryLabel(80, { charging: false, hoursLeft: 6.4 })).toBe('Bateria: 80% · cerca de 6 h')
  expect(batteryLabel(5, { charging: false, hoursLeft: 0.4 })).toBe('Bateria: 5% · menos de 1 h')
  expect(batteryLabel(40, { charging: true, hoursLeft: null })).toBe('Bateria: 40% · carregando')
  expect(batteryLabel(40, { charging: false, hoursLeft: null })).toBe('Bateria: 40%')
})
