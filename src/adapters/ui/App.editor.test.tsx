import { render, screen, within } from '@testing-library/react'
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
  const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }))
  return { user, click }
}

const pending = () => screen.queryByRole('region', { name: 'Alterações pendentes' })

afterEach(() => {
  localStorage.clear()
  Reflect.deleteProperty(navigator, 'getGamepads')
})

it('mostra nos botões qual tem macro', async () => {
  const { click } = await demo()
  await click('Macros')
  await click('Adicionar passo')
  await click('A')
  await click('Gravar macro')
  await screen.findByText('Macro gravada e conferida.')
  await click('Botões')
  expect(screen.getByRole('button', { name: /Macro 1 ativa em PR/ })).toBeInTheDocument()
})

it('volta ao padrão só a categoria aberta', async () => {
  const { user, click } = await demo()
  await click('Gatilhos')
  const field = screen.getByRole('spinbutton', { name: 'LT início (valor)' })
  await user.clear(field)
  await user.type(field, '50')
  await click('Voltar gatilhos ao padrão')
  expect(screen.getByRole('spinbutton', { name: 'LT início (valor)' })).toHaveValue(0)
})

it('salvando automaticamente mostra só o indicador, sem a barra', async () => {
  localStorage.setItem('salvar-auto', '1')
  const { click, user } = await demo()
  await click('Gatilhos')
  const field = screen.getByRole('spinbutton', { name: 'LT fim (valor)' })
  await user.clear(field)
  await user.type(field, '200')
  expect(screen.getByRole('status', { name: 'Salvando' })).toBeInTheDocument()
  expect(pending()).not.toBeInTheDocument()
})

it('testa a vibração de cada motor', async () => {
  const playEffect = vi.fn(async () => 'complete')
  const pad = { id: '2dc8', connected: true, mapping: 'standard', buttons: [], axes: [], vibrationActuator: { playEffect } }
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
  const { click } = await demo()
  await click('Vibração')
  await click('Testar motor esquerdo')
  expect(playEffect).toHaveBeenLastCalledWith('dual-rumble', { duration: 800, strongMagnitude: 1, weakMagnitude: 0 })
  await click('Testar motor direito')
  expect(playEffect).toHaveBeenLastCalledWith('dual-rumble', { duration: 800, strongMagnitude: 0, weakMagnitude: 1 })
})

it('giroscópio ligado mostra o analógico que ele move', async () => {
  const { click, user } = await demo()
  await click('Giroscópio')
  await user.click(screen.getByRole('radio', { name: 'Analógico direito' }))
  const card = screen.getByRole('heading', { name: 'Testar o giroscópio' }).parentElement!
  expect(within(card).getByText('Agora: 0%')).toBeInTheDocument()
})
