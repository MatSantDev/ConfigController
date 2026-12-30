import { createGameWatcher, nextGame, parseTasklist } from './games.mjs'

const empty = { seen: [], pending: null }
const listed = ['Stardew Valley.exe', 'b.exe']

it('lê os nomes do tasklist', () => {
  expect(parseTasklist('"Stardew Valley.exe","10","Console","1","5 K"\r\n')).toEqual(['Stardew Valley.exe'])
})

it('jogo que abre fica pendente, sem ligar para maiúsculas', () => {
  expect(nextGame(empty, ['stardew valley.EXE'], listed).pending).toBe('Stardew Valley.exe')
})

it('jogo já visto não repete', () => {
  expect(nextGame({ seen: ['b.exe'], pending: null }, ['b.exe'], listed).pending).toBe(null)
})

it('jogo fechado antes de gravar sai de pendente', () => {
  expect(nextGame({ seen: ['b.exe'], pending: 'b.exe' }, [], listed)).toEqual(empty)
})

it('dois jogos: vale o último que abriu', () => {
  const first = nextGame(empty, ['b.exe'], listed)
  expect(nextGame(first, ['Stardew Valley.exe', 'b.exe'], listed).pending).toBe('Stardew Valley.exe')
})

function watcher(results) {
  const apply = vi.fn(async () => results.shift())
  const notify = vi.fn()
  let running = ['b.exe']
  const w = createGameWatcher({ names: () => listed, processes: async () => running, apply, notify })
  return { w, apply, notify, close: () => { running = [] } }
}

const off = { ok: false, reason: 'sem-controle', message: 'Ligue o controle para usar o perfil do jogo.' }
const done = { ok: true, written: true, profile: 'Fazenda', game: 'b.exe' }

const ticks = async (w, n) => { for (let i = 0; i < n; i++) await w.tick() }

it('controle ligado depois do jogo: tenta de novo com folga e avisa uma vez só', async () => {
  const { w, apply, notify } = watcher([off, off, done])
  await ticks(w, 6)
  expect(apply).toHaveBeenCalledTimes(1)
  await ticks(w, 14)
  expect(apply.mock.calls).toEqual([['b.exe', true], ['b.exe', true], ['b.exe', true]])
  expect(notify.mock.calls).toEqual([['Perfil por jogo', off.message], ['Perfil "Fazenda" no controle', 'b.exe']])
})

it('falha de gravação não se repete enquanto o jogo segue aberto', async () => {
  const { w, apply, notify } = watcher([{ ok: false, reason: 'falha', message: 'x' }])
  await ticks(w, 20)
  expect(apply).toHaveBeenCalledTimes(1)
  expect(notify).toHaveBeenCalledTimes(1)
})

it('app ocupado: tenta na volta seguinte; sem texto não avisa', async () => {
  const { w, apply, notify } = watcher([{ ok: false, reason: 'depois', message: '' }, done])
  await ticks(w, 2)
  expect(apply).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledTimes(1)
})

it('depois da primeira gravação não pede outro backup; sem gravar não avisa', async () => {
  const { w, apply, notify, close } = watcher([done, { ...done, written: false }])
  await w.tick()
  close()
  await w.tick()
  const again = createGameWatcher({ names: () => listed, processes: async () => ['b.exe'], apply, notify })
  await again.tick()
  expect(notify).toHaveBeenCalledTimes(1)
})

it('lista vazia não consulta os processos', async () => {
  const processes = vi.fn()
  await createGameWatcher({ names: () => [], processes, apply: vi.fn(), notify: vi.fn() }).tick()
  expect(processes).not.toHaveBeenCalled()
})

it('janela ainda carregando: tenta de novo sem avisar', async () => {
  const { w, apply, notify } = watcher([null, done])
  await w.tick()
  await w.tick()
  expect(apply).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledTimes(1)
})

function session(results) {
  const apply = vi.fn(async () => ({ ...done, previous: 0 }))
  const restore = vi.fn(async () => results.shift() ?? { ok: true, written: true })
  const notify = vi.fn()
  let running = ['b.exe']
  const w = createGameWatcher({ names: () => listed, processes: async () => running, apply, restore, notify })
  return { w, apply, restore, notify, run: (list) => { running = list } }
}

it('fechou o jogo: volta ao perfil anterior uma vez', async () => {
  const { w, restore, notify, run } = session([])
  await ticks(w, 2)
  expect(restore).not.toHaveBeenCalled()
  run([])
  await ticks(w, 3)
  expect(restore.mock.calls).toEqual([[0]])
  expect(notify).toHaveBeenLastCalledWith('Jogo fechado', 'O controle voltou ao perfil anterior.')
})

it('trocando de um jogo para outro, volta ao perfil de antes dos dois', async () => {
  const { w, apply, restore, run } = session([])
  await w.tick()
  apply.mockResolvedValueOnce({ ...done, previous: 2 })
  run(['b.exe', 'Stardew Valley.exe'])
  await w.tick()
  run([])
  await w.tick()
  expect(restore.mock.calls).toEqual([[0]])
})

it('sem controle ao fechar: tenta de novo depois, sem avisar', async () => {
  const { w, restore, notify, run } = session([off])
  await w.tick()
  run([])
  await ticks(w, 10)
  expect(restore).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledTimes(2)
})

it('avisa os jogos abertos a cada volta, mesmo com o perfil falhando, e quando todos fecham', async () => {
  const seen = []
  let running = ['b.exe']
  const w = createGameWatcher({ names: () => listed, processes: async () => running, notify: () => {}, onSeen: (names) => seen.push(names), apply: async () => { throw new Error('x') } })
  await ticks(w, 2)
  running = []
  await w.tick()
  expect(seen).toEqual([['b.exe'], ['b.exe'], []])
})

it('erro no diário não impede o perfil do jogo', async () => {
  const apply = vi.fn(async () => ({ ok: true }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await ticks(createGameWatcher({ names: () => listed, processes: async () => ['b.exe'], notify: () => {}, onSeen: () => { throw new Error('x') }, apply }), 3)
  expect(apply).toHaveBeenCalled()
  vi.restoreAllMocks()
})

it('os ajustes do perfil valem com o jogo aberto, mesmo sem nada a gravar, e saem ao fechar', async () => {
  const virtual = { dpad: true, lx: 0, ly: 15, rx: 0, ry: 0 }
  const onVirtual = vi.fn()
  let running = ['b.exe']
  const w = createGameWatcher({ names: () => listed, processes: async () => running, apply: async () => ({ ...done, written: false, virtual }), restore: async () => null, notify: vi.fn(), onVirtual })
  await w.tick()
  expect(onVirtual).toHaveBeenLastCalledWith(virtual)
  running = []
  await w.tick()
  expect(onVirtual).toHaveBeenLastCalledWith(null)
})
