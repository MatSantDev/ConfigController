// Nada se perde: macros vão com o perfil, bibliotecas vão com o backup e macro editada avisa ao sair.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { defaultSlot } from '../../domain/record'
import { DemoTransport } from '../demo'
import { App } from './App'
import { macroStore, profileStore } from './library-store'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }
const still: [number, number] = [127, 127]
const macro = (slot: 0 | 1, index: number, name: string, trigger: string, button: string) =>
  ({ slot, index, name, trigger, cycles: 1, intervalMs: 0, steps: [{ ms: 50, buttons: [button], ls: still, rs: still }] })
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

// Perfil 1 com "Pulo" em PR; Perfil 2 com "Velha" no mesmo botão e "Outra" em PL
async function open() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, FAST)
  const first = await session.connect()
  let r = (await session.applyChanges(session.confirm(session.planChanges(first.record, defaultSlot(first.record.toDoc(), 1, 'Dois'), 2, 2)))).record
  for (const m of [macro(0, 0, 'Pulo', 'P1', 'A'), macro(1, 2, 'Velha', 'P1', 'B'), macro(1, 3, 'Outra', 'P2', 'B')]) r = await session.saveMacro(r, m)
  const user = userEvent.setup()
  const view = render(<App wiring={{ supported: true, openKnown: async () => ({ session }), openReal: async () => null, onInput: () => () => {} }} />)
  await screen.findByText('Configuração lida do controle.')
  const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }))
  const inController = async (slot: 0 | 1) => {
    const doc = (await session.readConfig()).record.toDoc()
    return (await session.readProfileMacros(doc, slot)).map((m) => [m.index, m.name, m.steps[0]!.buttons[0]])
  }
  return { user, click, inController, view }
}

async function write(click: (n: string | RegExp) => Promise<void>) {
  await click('Revisar e gravar')
  const dialog = screen.getByRole('dialog', { name: 'Confirmar gravação' })
  expect(within(dialog).getByText('Macros do Perfil 2')).toBeInTheDocument()
  expect(within(dialog).getByText('Velha, Outra')).toBeInTheDocument()
  await click('Gravar no controle')
  await screen.findByText('Gravado na flash e conferido na releitura.')
}

it('copiar um perfil leva as macros, com os passos', async () => {
  const { click, inController } = await open()
  await click('Perfis')
  await click('Copiar para o Perfil 2')
  await screen.findByText(/copiado para o Perfil 2, com as macros/)
  await write(click)
  expect(await inController(1)).toEqual([[0, 'Pulo', 'A']])
  expect(await inController(0)).toEqual([[0, 'Pulo', 'A']])
})

it('copiar sem as macros mantém as do destino', async () => {
  const { user, click, inController } = await open()
  await click('Perfis')
  await user.click(screen.getByRole('switch', { name: /Levar as macros junto/ }))
  await click('Copiar para o Perfil 2')
  await screen.findByText(/copiado para o Perfil 2\. Falta/)
  expect(screen.queryByText('Macros do Perfil 2')).not.toBeInTheDocument()
  expect((await inController(1)).length).toBe(2)
})

it('perfil da biblioteca guarda e devolve as macros', async () => {
  const { user, click, inController } = await open()
  await click('Perfis')
  await user.clear(screen.getByRole('textbox', { name: 'Nome na biblioteca' }))
  await user.type(screen.getByRole('textbox', { name: 'Nome na biblioteca' }), 'Corrida')
  await click('Salvar na biblioteca')
  expect(await screen.findByText('1 macro')).toBeInTheDocument()
  await click('Perfil 2')
  await click('Aplicar Corrida')
  await write(click)
  expect(await inController(1)).toEqual([[0, 'Pulo', 'A']])
})

it('restaurar junta as bibliotecas do arquivo sem trocar as deste PC', async () => {
  const { user, click } = await open()
  const m = (name: string, ms: number) => ({ name, trigger: 'P1', cycles: 1, intervalMs: 0, steps: [{ ms, buttons: ['A'], ls: still, rs: still }] })
  macroStore.write([m('Minha', 10)])
  const texts: Blob[] = []
  const make = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { texts.push(b as Blob); return 'blob:x' })
  await click('Perfis')
  await click('Baixar backup')
  await screen.findByText('Backup baixado.')
  make.mockRestore()
  const text = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsText(texts[0]!) })
  const file = JSON.parse(text)
  expect(file.bibliotecas.macros).toEqual([m('Minha', 10)])
  file.bibliotecas.macros = [m('Minha', 99), m('Nova', 20)]
  await user.upload(screen.getByLabelText('Restaurar de um arquivo'), new File([JSON.stringify(file)], 'b.json', { type: 'application/json' }))
  await click('Só as bibliotecas')
  expect(screen.getByText('1 item entrou nas bibliotecas.')).toBeInTheDocument()
  expect(macroStore.read()).toEqual([m('Minha', 10), m('Nova', 20)])
  expect(profileStore.read()).toEqual([])
})

it('backup com biblioteca estragada avisa e ainda deixa restaurar o controle', async () => {
  const { user, click } = await open()
  await click('Perfis')
  const { record } = await (async () => { const t = new DemoTransport(); return new ConfigSession(t, t, FAST).connect() })()
  const registro = Array.from(record.toBytes(), (x) => x.toString(16).padStart(2, '0')).join('')
  const file = { formato: 'ultimate2-backup-1', tema: 2, registro, macros: [], bibliotecas: { perfis: [{ name: 'x' }], macros: [] } }
  await user.upload(screen.getByLabelText('Restaurar de um arquivo'), new File([JSON.stringify(file)], 'b.json', { type: 'application/json' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('ficam de fora')
  expect(screen.getByRole('button', { name: 'Restaurar' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Só as bibliotecas' })).not.toBeInTheDocument()
})

it('macro editada pergunta antes de sair, e gravada não pergunta mais', async () => {
  const { user, click } = await open()
  await click('Macros')
  await screen.findByText('Passos (1 de 200)')
  await click('Adicionar passo')
  for (const leave of [() => click('Botões'), () => click('Perfil 2'), () => click('Reler'), () => user.click(screen.getByRole('radio', { name: '3 · vazia' }))]) {
    await leave()
    expect(screen.getByRole('dialog', { name: 'Macro não gravada' })).toBeInTheDocument()
    await click('Continuar editando')
    expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
  }
  await click('Gravar no controle')
  await screen.findByText('Macro gravada e conferida.')
  await user.click(screen.getByRole('radio', { name: '3 · vazia' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Passos (0 de 200)')).toBeInTheDocument()
})

it('macro gravada não pergunta nem enquanto os passos ainda estão sendo relidos', async () => {
  const { user, click } = await open()
  await click('Macros')
  await screen.findByText('Passos (1 de 200)')
  await click('Adicionar passo')
  // no controle de verdade a releitura demora: a de depois da gravação aqui não termina nunca.
  // Só ela: o backup de antes da gravação também lê as macros
  const save = ConfigSession.prototype.saveMacro
  vi.spyOn(ConfigSession.prototype, 'saveMacro').mockImplementation(async function (this: ConfigSession, base, draft) {
    const record = await save.call(this, base, draft)
    vi.spyOn(ConfigSession.prototype, 'readMacro').mockReturnValue(new Promise(() => {}))
    return record
  })
  await click('Gravar no controle')
  await screen.findByText('Macro gravada e conferida.')
  expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
  await user.click(screen.getByRole('radio', { name: '3 · vazia' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Passos (0 de 200)')).toBeInTheDocument()
})

it('reler descarta a macro editada quando a pessoa confirma', async () => {
  const { click } = await open()
  await click('Macros')
  await screen.findByText('Passos (1 de 200)')
  await click('Adicionar passo')
  await click('Reler')
  await click('Sair sem gravar')
  await screen.findByText('Configuração relida, edições locais descartadas.')
  expect(await screen.findByText('Passos (1 de 200)')).toBeInTheDocument()
})

it('se a gravação da macro falha, os passos editados continuam na tela', async () => {
  const { click } = await open()
  await click('Macros')
  await screen.findByText('Passos (1 de 200)')
  await click('Adicionar passo')
  const fail = vi.spyOn(ConfigSession.prototype, 'saveMacro').mockRejectedValueOnce(new Error('caiu no meio'))
  await click('Gravar no controle')
  expect(await screen.findByText('caiu no meio')).toBeInTheDocument()
  fail.mockRestore()
  await new Promise((ok) => setTimeout(ok, 200))
  expect(screen.getByText('Passos (2 de 200)')).toBeInTheDocument()
  await click('Botões')
  expect(screen.getByRole('dialog', { name: 'Macro não gravada' })).toBeInTheDocument()
})

it('se as macros da cópia falham no meio, a tela mostra o que ficou no controle', async () => {
  const { click } = await open()
  await click('Perfis')
  await click('Copiar para o Perfil 2')
  await screen.findByText(/com as macros/)
  await click('Revisar e gravar')
  const fail = vi.spyOn(ConfigSession.prototype, 'applyChanges').mockRejectedValueOnce(new Error('caiu no meio'))
  await click('Gravar no controle')
  expect(await screen.findByText('caiu no meio')).toBeInTheDocument()
  fail.mockRestore()
  expect(screen.queryByRole('button', { name: 'Revisar e gravar' })).not.toBeInTheDocument()
})
