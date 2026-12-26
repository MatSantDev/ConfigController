import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'
import type { Wiring } from './wiring'
import { decode, encode } from '../../domain/record'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

let down = false
const pad = () => ({ id: '2dc8', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && down, value: 0 })) })

// relógio de mentira para o turbo: os apertos se contam por tempo, e com o real uma máquina carregada
// esticava cada ciclo até não caberem os 8 apertos no mesmo segundo. O setTimeout segue real para a Testing Library.
beforeEach(() => void vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setInterval', 'clearInterval'] }))
afterEach(() => {
  vi.useRealTimers()
  down = false
  Reflect.deleteProperty(navigator, 'getGamepads')
})

it('botão em turbo fica marcado na lista até ser segurado sem repetir', async () => {
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] })
  const t = new DemoTransport()
  const wiring: Wiring = { supported: true, openKnown: async () => null, openReal: async () => ({ session: new ConfigSession(t, t, FAST) }), onInput: () => () => {} }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
  await screen.findByText('Configuração lida do controle.')

  for (let i = 0; i < 12; i++) {
    down = true
    await wait(30)
    down = false
    await wait(30)
  }
  await wait(250)
  expect(screen.getByText('Turbo ligado em A')).toBeInTheDocument()

  // soltar e trocar de categoria não apaga a marca
  await wait(1200)
  await user.click(screen.getByRole('button', { name: 'Gatilhos' }))
  await user.click(screen.getByRole('button', { name: 'Botões' }))
  expect(screen.getByText('Turbo ligado em A')).toBeInTheDocument()

  down = true
  for (let i = 0; i < 14; i++) await wait(100)
  expect(screen.queryByText('Turbo ligado em A')).toBeNull()
  down = false
})

it('dois botões mandam A: pergunta qual foi e marca só o escolhido', async () => {
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] })
  const t = new DemoTransport()
  const doc = decode(t.cfg)
  doc.slots[0].mapping.P4 = 'A'
  t.cfg = encode(doc, t.cfg).record
  const wiring: Wiring = { supported: true, openKnown: async () => null, openReal: async () => ({ session: new ConfigSession(t, t, FAST) }), onInput: () => () => {} }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
  await screen.findByText('Configuração lida do controle.')

  for (let i = 0; i < 12; i++) {
    down = true
    await wait(30)
    down = false
    await wait(30)
  }
  await wait(250)
  expect(screen.queryByText(/^Turbo ligado em (A|R4)$/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Foi o R4' }))
  expect(screen.getByText('Turbo ligado em R4')).toBeInTheDocument()
  expect(screen.queryByText('Turbo ligado em A')).toBeNull()
})
