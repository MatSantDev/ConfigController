import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }
afterEach(() => localStorage.clear())

async function open() {
  const t = new DemoTransport()
  const view = render(<App wiring={{ supported: true, openKnown: async () => ({ session: new ConfigSession(t, t, FAST) }), openReal: async () => null, onInput: () => () => {} }} />)
  await screen.findByText('Configuração lida do controle.')
  await userEvent.click(screen.getByRole('button', { name: 'Perfil' }))
  return view
}

it('salva um perfil, continua lá ao reabrir, aplica em outro e apaga com confirmação', async () => {
  const user = userEvent.setup()
  const first = await open()
  await user.type(screen.getByRole('textbox', { name: 'Nome na biblioteca' }), 'Corrida')
  await user.click(screen.getByRole('button', { name: 'Salvar Perfil 1' }))
  first.unmount()

  await open()
  await user.click(screen.getByRole('button', { name: 'Perfil 2' }))
  await user.click(screen.getByRole('button', { name: 'Aplicar Corrida' }))
  expect(screen.getByText(/"Corrida" aplicado no Perfil 2/)).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Nome do perfil' })).toHaveValue('Corrida')
  expect(screen.getByRole('button', { name: /^Gravar \(\d+\)/ })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Apagar Corrida' }))
  await user.click(screen.getByRole('button', { name: 'Confirmar: apagar Corrida' }))
  expect(screen.getByText('Nenhum perfil salvo ainda.')).toBeInTheDocument()
})

it('lista ilegível não é perdida ao salvar outra', async () => {
  localStorage.setItem('biblioteca', 'estragada')
  await open()
  await userEvent.type(screen.getByRole('textbox', { name: 'Nome na biblioteca' }), 'Novo')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar Perfil 1' }))
  expect(localStorage.getItem('biblioteca-ilegivel')).toBe('estragada')
})

it('importar arquivo errado avisa e não muda nada', async () => {
  await open()
  await userEvent.upload(screen.getByLabelText(/Importar de um arquivo/), new File(['{}'], 'x.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('não é um arquivo de perfis')
})
