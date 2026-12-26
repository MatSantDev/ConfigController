import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

async function demo() {
  const t = new DemoTransport()
  const user = userEvent.setup()
  render(<App wiring={{ supported: true, openKnown: async () => null, openReal: async () => ({ session: new ConfigSession(t, t, FAST) }), onInput: () => () => {} }} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
  await screen.findByText('Configuração lida do controle.')
  return { t, user }
}
const click = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }))

it('baixar backup não descarta as edições pendentes', async () => {
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => {}
  const { user } = await demo()
  await user.selectOptions(screen.getByLabelText('A'), 'B')
  await click(user, 'Perfil')
  await click(user, 'Baixar backup')
  await screen.findByText('Backup baixado.')
  expect(screen.getByRole('button', { name: 'Gravar (1)' })).toBeInTheDocument()
})

it('macro com valor inválido avisa e mantém os passos na tela', async () => {
  const { t, user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await user.clear(screen.getByLabelText('Repetições'))
  t.log.length = 0
  await click(user, 'Gravar no controle')
  expect(await screen.findByRole('alert')).toHaveTextContent('repetições')
  expect(screen.getByText('Passos (1 de 200)')).toBeInTheDocument()
})
