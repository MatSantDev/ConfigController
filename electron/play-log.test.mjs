import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addSeen, batteryDrop, createPlayLog } from './play-log.mjs'

const MIN = 60_000
const flat = (level, from, to) => ({ level, from, to })

describe('addSeen', () => {
  it('voltas seguidas são uma sessão só', () => {
    const log = addSeen(addSeen([], 0, ['a.exe'], []), 5000, ['a.exe'], [])
    expect(log).toEqual([{ game: 'a.exe', from: 0, to: 5000, drop: null, over: 0 }])
  })

  it('PC suspenso com o jogo aberto: o tempo dormindo fica de fora', () => {
    const log = addSeen(addSeen([], 0, ['a.exe'], []), 3 * MIN, ['a.exe'], [])
    expect(log.map((s) => [s.from, s.to])).toEqual([[0, 0], [3 * MIN, 3 * MIN]])
  })

  it('dois jogos ao mesmo tempo contam os dois', () => {
    const log = addSeen(addSeen([], 0, ['a.exe', 'b.exe'], []), 5000, ['b.exe', 'a.exe'], [])
    expect(log.map((s) => [s.game, s.to])).toEqual([['a.exe', 5000], ['b.exe', 5000]])
  })

  it('relógio do PC pulando anos não apaga o diário', () => {
    const old = [{ game: 'a.exe', from: 0, to: 1, drop: null, over: 0 }]
    expect(addSeen(old, 3000 * 24 * 60 * MIN, ['b.exe'], [])).toHaveLength(2)
  })

  it('guarda só as 3000 sessões mais novas', () => {
    const old = Array.from({ length: 3000 }, (_, i) => ({ game: 'a.exe', from: i, to: i, drop: null, over: 0 }))
    const log = addSeen(old, 60 * MIN, ['b.exe'], [])
    expect(log).toHaveLength(3000)
    expect(log.at(-1).game).toBe('b.exe')
  })

  it('o mesmo .exe cadastrado com outra caixa conta uma vez só', () => {
    const log = addSeen(addSeen([], 0, ['A.exe', 'a.exe'], []), 5000, ['a.exe'], [])
    expect(log).toHaveLength(1)
    expect(log[0].to).toBe(5000)
  })
})

describe('batteryDrop', () => {
  const runs = [flat(80, 0, 10 * MIN), flat(77, 12 * MIN, 22 * MIN), flat(74, 24 * MIN, 30 * MIN)]
  it('soma as quedas de dentro do jogo', () => {
    expect(batteryDrop(runs, 0, 30 * MIN)).toEqual({ drop: 6, over: 30 * MIN })
    // só 17 minutos com leitura dentro do jogo
    expect(batteryDrop(runs, 13 * MIN, 35 * MIN)).toBe(null)
  })
  it('controle desligado no meio: a queda de um pedaço não vale pelo jogo todo', () => {
    // 30 min de leituras em 4 h de jogo: o tempo medido vai junto
    expect(batteryDrop(runs, 0, 240 * MIN)).toEqual({ drop: 6, over: 30 * MIN })
    expect(batteryDrop([...runs, flat(70, 90 * MIN, 100 * MIN)], 0, 240 * MIN)).toBe(null)
  })
  it('sem base para dizer: carga no meio, nível parado, poucas leituras ou pouco tempo', () => {
    expect(batteryDrop([...runs, flat(90, 32 * MIN, 40 * MIN)], 0, 40 * MIN)).toBe(null)
    expect(batteryDrop([flat(100, 0, 60 * MIN)], 0, 60 * MIN)).toBe(null)
    expect(batteryDrop([], 0, 60 * MIN)).toBe(null)
    expect(batteryDrop([flat(80, 0, 2 * MIN), flat(77, 3 * MIN, 5 * MIN)], 0, 60 * MIN)).toBe(null)
  })
})

describe('createPlayLog', () => {
  let dir
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'diario-')) })
  afterEach(() => rmSync(dir, { recursive: true }))
  const open = (clock) => createPlayLog({ file: join(dir, 'diario.json'), runs: () => [], now: () => clock.t })

  it('guarda ao abrir, a cada minuto e ao fechar, e continua depois de reabrir o app', () => {
    const clock = { t: 0 }
    const saved = () => JSON.parse(readFileSync(join(dir, 'diario.json'), 'utf8'))
    const log = open(clock)
    log.seen(['a.exe'])
    expect(saved()).toHaveLength(1)
    clock.t = 5000
    log.seen(['a.exe'])
    expect(saved()[0].to).toBe(0)
    clock.t = 60_000
    log.seen(['a.exe'])
    expect(saved()[0].to).toBe(60_000)
    clock.t = 65_000
    log.seen(['a.exe'])
    clock.t = 70_000
    log.seen([])
    expect(saved()[0].to).toBe(65_000)
    expect(open(clock).list()).toEqual(log.list())
  })

  it('arquivo quebrado: guarda uma cópia e recomeça', () => {
    writeFileSync(join(dir, 'diario.json'), '[{"game":')
    const log = open({ t: 0 })
    expect(log.list()).toEqual([])
    expect(readFileSync(join(dir, 'diario-ilegivel.json'), 'utf8')).toBe('[{"game":')
    log.seen(['a.exe'])
    expect(log.list()).toHaveLength(1)
  })

  it('arquivo que não abre nem copia nunca é sobrescrito', () => {
    // uma pasta no lugar da cópia: ler falha e copiar também
    writeFileSync(join(dir, 'diario.json'), '[{')
    mkdirSync(join(dir, 'diario-ilegivel.json'))
    open({ t: 0 }).seen(['a.exe'])
    expect(readFileSync(join(dir, 'diario.json'), 'utf8')).toBe('[{')
  })

  it('disco cheio ou arquivo preso não para a vigia', () => {
    const log = createPlayLog({ file: join(dir, 'nao-existe', 'diario.json'), runs: () => [], now: () => 0 })
    expect(() => log.seen(['a.exe'])).not.toThrow()
    expect(log.list()).toHaveLength(1)
  })
})
