import { DemoTransport } from '../adapters/demo'
import { parseBackup } from './backup'
import { ConfigSession } from './config-session'
import { ControllerLink } from './link'
import { defaultSlot } from '../domain/record'
import type { MacroDraft } from '../domain/macros'

const FAST = { timeoutMs: 20, commitTimeoutMs: 20, settleMs: 0 }
const steps = [{ ms: 50, buttons: ['B'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }]
const macro = (index: number, trigger: string): MacroDraft => ({ slot: 0, index, name: trigger, trigger, cycles: 1, intervalMs: 0, steps })

async function connected(t = new DemoTransport()) {
  const session = new ConfigSession(t, t, FAST)
  return { t, session, snap: await session.connect() }
}

describe('restauração', () => {
  it('volta a um backup em que o perfil 2 ainda estava vazio', async () => {
    const { session, snap } = await connected()
    const saved = parseBackup(JSON.stringify(await session.backup(snap.record, 2)))
    const plan = session.planChanges(snap.record, defaultSlot(snap.record.toDoc(), 1, 'Dois'), 2, 2)
    const { record } = await session.applyChanges(session.confirm(plan))
    const out = await session.restore(record, saved)
    expect(out.record.toDoc().slots[1].flag).not.toBe('enabled')
    expect(out.record.toDoc().slots[0]).toEqual(snap.record.toDoc().slots[0])
  })

  it('troca os botões de duas macros entre si', async () => {
    const { session, snap } = await connected()
    let r = await session.saveMacro(snap.record, macro(0, 'P1'))
    r = await session.saveMacro(r, macro(1, 'P2'))
    const saved = await session.backup(r, 2)
    for (const i of [0, 1]) r = await session.saveMacro(r, { ...macro(i, ''), steps: [] })
    r = await session.saveMacro(r, macro(0, 'P2'))
    r = await session.saveMacro(r, macro(1, 'P1'))
    const { record } = await session.restore(r, saved)
    expect(record.toDoc().slots[0].macros.records.slice(0, 2).map((m) => m.name)).toEqual(['P1', 'P2'])
  })

  it('backup feito fora do modo XInput não apaga as macros ao restaurar', async () => {
    const { t, session, snap } = await connected()
    const r = await session.saveMacro(snap.record, macro(0, 'P1'))
    const doc = r.toDoc()
    doc.gamepad_mode = 0
    const saved = parseBackup(JSON.stringify(await session.backup(r.withChanges(doc).next, 2)))
    expect(saved.macros).toBeNull()
    const { record } = await session.restore(r, saved)
    expect(record.toDoc().slots[0].macros.total_cnt).toBe(1)
    expect(t.macros.get(3 << 8)?.[0]).toBe(50)
  })

  it('macro inválida no arquivo é recusada antes de gravar qualquer coisa', async () => {
    const { t, session, snap } = await connected()
    const good = await session.backup(snap.record, 2)
    const doc = snap.record.toDoc()
    doc.slots[0].mapping.A = 'B'
    const plan = session.planChanges(snap.record, doc, 2, 2)
    const { record } = await session.applyChanges(session.confirm(plan))
    const before = t.cfg.slice()
    const bad = { ...good, macros: [{ ...macro(0, 'P1'), steps: [{ ...steps[0]!, ms: -1 }] }] }
    await expect(session.restore(record, bad)).rejects.toThrow()
    expect(t.cfg).toEqual(before)
  })

  it('tema desconhecido no backup não derruba a restauração', async () => {
    const { session, snap } = await connected()
    const saved = await session.backup(snap.record, 1)
    expect((await session.restore(snap.record, saved)).theme).toBe(2)
  })
})

it('resposta atrasada de uma tentativa anterior não embaralha a leitura', async () => {
  const t = new DemoTransport(Uint8Array.from({ length: 1592 }, (_, i) => (i * 7) & 0xff))
  t.start()
  // o segundo pedido demora mais que o prazo; a repetição responde na hora seguinte
  const slow = { kind: 'demo' as const, open: async () => {}, close: async () => {}, onReport: t.onReport.bind(t), send: async (p: Uint8Array) => { setTimeout(() => void t.send(p), ++n === 2 ? 25 : n === 3 ? 10 : 0) } }
  let n = 0
  expect(await new ControllerLink(slow, FAST).readConfig()).toEqual(t.cfg)
})
