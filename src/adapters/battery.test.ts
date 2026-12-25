import { batteryOf } from './battery'
import { DemoTransport } from './demo'

const FAST = { timeoutMs: 15 }

it('lê a bateria e solta o controle', async () => {
  const t = new DemoTransport()
  t.battery = 37
  expect(await batteryOf(t, t, FAST)).toBe(37)
  expect(t.running).toBe(false)
})

it('pelo cabo não há leitura', async () => {
  const t = new DemoTransport()
  t.battery = null
  expect(await batteryOf(t, t, FAST)).toBeNull()
  expect(t.running).toBe(false)
})
