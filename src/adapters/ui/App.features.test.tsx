import { render, screen } from '@testing-library/react'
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
    openKnown: async () => null,
    openReal: async () => ({ session: new ConfigSession(t, t, FAST) }),
    onInput: () => () => {},
  }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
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
  localStorage.setItem('macro-vista', 'lista')
  const { user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await click(user, 'Duplicar')
  expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
  // a cópia fica aberta e o original volta a ser uma linha
  expect(screen.getAllByRole('button', { name: /^Passo \d/ }).map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'true'])
  await click(user, 'B')
  await click(user, 'Subir')
  expect(screen.getAllByRole('button', { name: /^Passo \d/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Passo 1: B, 50 ms', 'Passo 2: pausa, 50 ms'])
  await click(user, 'Remover')
  expect(screen.getByRole('button', { name: 'Passo 1: pausa, 50 ms' })).toHaveAttribute('aria-expanded', 'false')
})

it('a vista das macros fica guardada, e trocar de vista não é editar', async () => {
  const { user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Lista')
  await click(user, 'Linha do tempo')
  await click(user, 'Lista')
  expect(localStorage.getItem('macro-vista')).toBe('lista')
  // sem edição, sair não pergunta
  await click(user, 'Manual')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: 'Manual' })).toHaveAttribute('aria-current', 'page')
})

it('na linha do tempo, abrir e dar zoom não é editar, e os controles do passo são os mesmos', async () => {
  const { user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await click(user, 'B')
  await click(user, 'Duplicar')
  await click(user, 'Mais zoom')
  await click(user, 'Mover para antes')
  expect(screen.getByRole('button', { name: 'Ajustar à tela' })).toBeEnabled()
  expect(screen.getAllByRole('button', { name: /^Passo \d/ }).map((b) => b.getAttribute('aria-expanded'))).toEqual(['true', 'false'])
  expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
})

it('outra macro começa ajustada à tela, sem o zoom da anterior', async () => {
  const { user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await user.type(screen.getByLabelText('Nome da macro'), 'Combo')
  await click(user, 'Salvar na biblioteca')
  await click(user, 'Mais zoom')
  await click(user, 'Usar Combo')
  expect(screen.getByRole('button', { name: 'Ajustar à tela' })).toBeDisabled()
})

it('a prévia da macro não escreve no controle nem conta como edição', async () => {
  const { t, user } = await demo()
  await click(user, 'Macros')
  await click(user, 'Adicionar passo')
  await click(user, 'B')
  await user.type(screen.getByLabelText('Nome da macro'), 'Combo')
  // salva na biblioteca: a partir daqui não há edição por perder
  await click(user, 'Salvar na biblioteca')
  await click(user, 'Ver prévia')
  await new Promise((r) => setTimeout(r, 300))
  expect(wrote(t)).toBe(false)
  await click(user, 'Manual')
  expect(screen.queryByRole('dialog')).toBeNull()
})
