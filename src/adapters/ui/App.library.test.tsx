import { fireEvent, render, screen } from '@testing-library/react'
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
  await userEvent.click(screen.getByRole('button', { name: 'Perfis' }))
  return view
}

it('salva um perfil, continua lá ao reabrir, aplica em outro e apaga com confirmação', async () => {
  const user = userEvent.setup()
  const first = await open()
  await user.clear(screen.getByRole('textbox', { name: 'Nome na biblioteca' }))
  await user.type(screen.getByRole('textbox', { name: 'Nome na biblioteca' }), 'Corrida')
  await user.click(screen.getByRole('button', { name: 'Salvar na biblioteca' }))
  first.unmount()

  await open()
  await user.click(screen.getByRole('button', { name: 'Perfil 2' }))
  await user.click(screen.getByRole('button', { name: 'Aplicar Corrida' }))
  expect(screen.getByText(/"Corrida" aplicado no Perfil 2/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Revisar e gravar' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Configurar' }))
  await user.click(screen.getByRole('button', { name: 'Perfil' }))
  expect(screen.getByRole('textbox', { name: 'Nome do perfil' })).toHaveValue('Corrida')
  await user.click(screen.getByRole('button', { name: 'Perfis' }))

  await user.click(screen.getByRole('button', { name: 'Apagar Corrida' }))
  await user.click(screen.getByRole('button', { name: 'Confirmar: apagar Corrida' }))
  expect(screen.getByText('Nenhum perfil salvo ainda.')).toBeInTheDocument()
})

it('lista ilegível não é perdida ao salvar outra', async () => {
  localStorage.setItem('biblioteca', 'estragada')
  await open()
  await userEvent.clear(screen.getByRole('textbox', { name: 'Nome na biblioteca' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Nome na biblioteca' }), 'Novo')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar na biblioteca' }))
  expect(localStorage.getItem('biblioteca-ilegivel')).toBe('estragada')
})

it('importar arquivo errado avisa e não muda nada', async () => {
  await open()
  await userEvent.upload(screen.getByLabelText(/Importar de um arquivo/), new File(['{}'], 'x.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('não é um arquivo de perfis')
})

it('o nome já vem do perfil, e o botão diz se a cópia da biblioteca está em dia', async () => {
  const user = userEvent.setup()
  await open()
  const name = screen.getByRole('textbox', { name: 'Nome na biblioteca' })
  expect(name).toHaveValue('Demo')
  await user.click(screen.getByRole('button', { name: 'Salvar na biblioteca' }))
  expect(screen.getByRole('button', { name: 'Salvo na biblioteca' })).toBeDisabled()

  // mudou o perfil depois de salvar: a cópia ficou para trás
  await user.click(screen.getByRole('button', { name: 'Configurar' }))
  await user.click(screen.getByRole('button', { name: 'Vibração' }))
  fireEvent.change(screen.getAllByRole('slider')[0]!, { target: { value: '2' } })
  await user.click(screen.getByRole('button', { name: 'Perfis' }))
  await user.click(screen.getByRole('button', { name: 'Atualizar na biblioteca' }))
  expect(screen.getByRole('button', { name: 'Salvo na biblioteca' })).toBeDisabled()
})

it('mostra o que o perfil salvo tem, sem aplicar nada', async () => {
  const user = userEvent.setup()
  await open()
  await user.click(screen.getByRole('button', { name: 'Salvar na biblioteca' }))
  const name = (screen.getByRole('textbox', { name: 'Nome na biblioteca' }) as HTMLInputElement).value
  const see = screen.getByRole('button', { name: `Ver ${name}` })
  expect(see).toHaveAttribute('aria-expanded', 'false')
  await user.click(see)
  expect(see).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByText('Controle virtual', { selector: 'dt' })).toBeInTheDocument()
  await user.click(see)
  expect(screen.queryByText('Controle virtual', { selector: 'dt' })).not.toBeInTheDocument()
})
