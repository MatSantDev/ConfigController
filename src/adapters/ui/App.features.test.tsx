import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { CMD_WRITE } from '../../domain/packet'
import { DemoTransport } from '../demo'
import { App } from './App'
import type { Wiring } from './wiring'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

async function demo(t = new DemoTransport()) {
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
  return { t, user }
}

const click = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => user.click(screen.getByRole('button', { name }))
const wrote = (t: DemoTransport) => t.log.some(([c]) => c === CMD_WRITE)

afterEach(() => localStorage.clear())

it('monta um combo num botão', async () => {
  const { user } = await demo()
  await click(user, 'Combinar PR')
  await click(user, 'PR: A')
  await click(user, 'PR: B')
  await click(user, /^Gravar( \(.+\))?$/)
  await click(user, 'Revisar e gravar')
  expect(screen.getByRole('dialog')).toHaveTextContent('Desativado → A + B')
})

it('pinta um LED só', async () => {
  const { user } = await demo()
  await click(user, 'Luzes')
  await user.click(screen.getByLabelText('Cor fixa'))
  const led = screen.getByLabelText('LED 3')
  const { fireEvent } = await import('@testing-library/react')
  fireEvent.input(led, { target: { value: '#ff0000' } })
  expect(document.querySelectorAll('.leds path')).toHaveLength(24)
  await click(user, /^Gravar( \(.+\))?$/)
  await click(user, 'Revisar e gravar')
  expect(screen.getByRole('dialog')).toHaveTextContent('Luzes, cor fixa, LED 3')
})

it('mostra a bateria e avisa quando o perfil editado não é o ativo', async () => {
  const { user } = await demo()
  expect(await screen.findByText('bateria 80%')).toBeInTheDocument()
  await click(user, 'Perfil 2')
  expect(screen.getByText(/não é o perfil ativo/)).toBeInTheDocument()
})

it('salva sozinho só quando ligado', async () => {
  const { t, user } = await demo()
  await click(user, 'Perfil')
  await user.click(screen.getByRole('switch', { name: 'Salvar automaticamente' }))
  await user.type(screen.getByLabelText('Nome do perfil'), 'x')
  expect(await screen.findByText('Gravado na flash e conferido na releitura.', {}, { timeout: 3000 })).toBeInTheDocument()
  expect(wrote(t)).toBe(true)
})

it('apagar perfil pede revisão mesmo com salvamento automático', async () => {
  const { t, user } = await demo()
  await click(user, 'Perfil')
  await user.click(screen.getByRole('switch', { name: 'Salvar automaticamente' }))
  await click(user, 'Apagar perfil')
  await new Promise((r) => setTimeout(r, 1500))
  expect(wrote(t)).toBe(false)
})

it('duplica e reordena passos de macro', async () => {
  const { user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await click(user, 'Duplicar')
  expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Subir' })[1]).toBeEnabled())
})
