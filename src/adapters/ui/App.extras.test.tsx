import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'
import { NoChannelError, type Wiring } from './wiring'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

function setup(over: Partial<Wiring> = {}) {
  const t = new DemoTransport()
  const wiring: Wiring = {
    supported: true,
    openDemo: () => ({ session: new ConfigSession(t, t, FAST), demo: true }),
    openReal: async () => null,
    onInput: () => () => {},
    ...over,
  }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  return { t, user }
}

const click = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => user.click(screen.getByRole('button', { name }))

async function demo() {
  const ctx = setup()
  await click(ctx.user, 'Abrir modo demo')
  await screen.findByText('Configuração lida do controle.')
  return ctx
}

it('abre o teste ao vivo e o manual sem conectar', async () => {
  const { user } = setup()
  await click(user, 'Teste ao vivo')
  expect(screen.getByRole('heading', { name: 'Teste ao vivo' })).toBeInTheDocument()
  await click(user, 'Manual')
  expect(screen.getByRole('heading', { name: 'Ligar e desligar' })).toBeInTheDocument()
})

it('grava uma macro', async () => {
  const { t, user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await click(user, 'A')
  await click(user, 'Gravar macro')
  expect(await screen.findByText('Macro gravada e conferida.')).toBeInTheDocument()
  expect(t.macros.get(3 << 8)?.[0]).toBe(50)
})

it('liga o giroscópio e conta como alteração pendente', async () => {
  const { user } = await demo()
  await click(user, 'Giroscópio')
  await user.click(screen.getByRole('radio', { name: 'Analógico direito' }))
  expect(screen.getByRole('region', { name: 'Alterações pendentes' })).toBeInTheDocument()
})

it('mostra o relatório quando o dispositivo não tem canal de configuração', async () => {
  const { user } = setup({
    openReal: async () => { throw new NoChannelError({ veredito: 'sem-canal', relatorio: '2dc8:310b teste' }) },
  })
  await click(user, 'Conectar controle')
  expect(await screen.findByText('2dc8:310b teste')).toBeInTheDocument()
})
