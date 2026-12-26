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
    openKnown: async () => null,
    openReal: async () => ({ session: new ConfigSession(t, t, FAST) }),
    onInput: () => () => {},
  }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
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
  await click('Gravar no controle')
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

it('direção de analógico num botão vira macro, e sair dela apaga a macro', async () => {
  const { user, click } = await demo()
  const up = () => screen.getByRole('combobox', { name: 'Up' })
  await user.selectOptions(up(), 'RS_Up')
  expect(pending()).not.toBeInTheDocument()
  await click('Gravar no controle')
  await screen.findByText('Macro gravada e conferida.')
  expect(up()).toHaveValue('RS_Up')
  expect(screen.getByRole('button', { name: 'Macro 1 ativa em Up: RS cima' })).toBeInTheDocument()
  await user.selectOptions(up(), 'B')
  await click('Apagar macro e trocar')
  await screen.findByText('Macro apagada.')
  expect(up()).toHaveValue('B')
  expect(screen.queryByRole('button', { name: /Macro 1 ativa/ })).not.toBeInTheDocument()
})

it('guarda uma macro na biblioteca e usa em outro lugar', async () => {
  const { user, click } = await demo()
  await click('Macros')
  await click('Adicionar passo')
  await user.type(screen.getByLabelText('Nome da macro'), 'Pulo')
  await user.selectOptions(screen.getByLabelText('Ao apertar'), 'loop')
  await user.selectOptions(screen.getByLabelText('Botão que dispara'), 'P2')
  await click('Salvar na biblioteca')
  expect(screen.getByRole('button', { name: 'Salva na biblioteca' })).toBeDisabled()
  await user.click(screen.getByRole('radio', { name: '3 · vazia' }))
  expect(screen.getByLabelText('Nome da macro')).toHaveValue('')
  await user.click(screen.getByText('Biblioteca de macros'))
  await click('Usar Pulo')
  expect(screen.getByLabelText('Nome da macro')).toHaveValue('Pulo')
  expect(screen.getByLabelText('Ao apertar')).toHaveValue('loop')
  expect(screen.getByLabelText('Botão que dispara')).toHaveValue('P2')
  expect(screen.getByText('Passos (1 de 200)')).toBeInTheDocument()
  await click('Gravar no controle')
  await screen.findByText('Macro gravada e conferida.')
  expect(screen.getByRole('radio', { name: '3 · Pulo' })).toBeInTheDocument()
  await click('Apagar Pulo')
  await click('Confirmar: apagar Pulo')
  expect(screen.getByText('Nenhuma macro salva ainda.')).toBeInTheDocument()
})

it('importar arquivo errado na biblioteca de macros avisa', async () => {
  const { user, click } = await demo()
  await click('Macros')
  await user.click(screen.getByText('Biblioteca de macros'))
  await user.upload(screen.getByLabelText(/Importar macros/), new File(['{}'], 'x.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('não é um arquivo de macros')
})
