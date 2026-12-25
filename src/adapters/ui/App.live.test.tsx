import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'
import type { Wiring } from './wiring'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

async function demo() {
  const t = new DemoTransport()
  const wiring: Wiring = {
    supported: true,
    openDemo: () => ({ session: new ConfigSession(t, t, FAST), demo: true }),
    openReal: async () => null,
    onInput: () => () => {},
  }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Abrir modo demo' }))
  await screen.findByText('Configuração lida do controle.')
  return user
}

// gamepad falso: meio analógico esquerdo para a direita e LT em 40%
function plug() {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: false, value: i === 6 ? 0.4 : 0 }))
  const pad = { id: '2dc8', connected: true, mapping: 'standard', buttons, axes: [0.5, 0, 0, 0] }
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
}

afterEach(() => void Reflect.deleteProperty(navigator, 'getGamepads'))

describe('leitura ao vivo na configuração', () => {
  it('mostra quanto o analógico está deslocado', async () => {
    plug()
    const user = await demo()
    await user.click(screen.getByRole('button', { name: 'Analógicos' }))
    expect(await screen.findByText('Agora: 50%')).toBeInTheDocument()
    expect(screen.getByText('Agora: 0%')).toBeInTheDocument()
  })

  it('mostra quanto o gatilho está apertado', async () => {
    plug()
    const user = await demo()
    await user.click(screen.getByRole('button', { name: 'Gatilhos' }))
    expect(await screen.findByText('Agora: 40%')).toBeInTheDocument()
    expect(screen.getByText('Agora: 0%')).toBeInTheDocument()
  })
})
