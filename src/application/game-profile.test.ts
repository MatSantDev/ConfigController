import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoTransport } from '../adapters/demo'
import type { SavedProfile } from '../domain/library'
import { CMD_COMMIT, CMD_MACRO_WRITE, CMD_WRITE } from '../domain/packet'
import { ConfigSession } from './config-session'

const macro = { index: 0, name: 'pulo', trigger: 'P2', cycles: 1 as const, intervalMs: 0, steps: [{ ms: 40, buttons: ['A'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }] }

async function connected() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, { timeoutMs: 20, commitTimeoutMs: 20, settleMs: 0 })
  const doc = (await session.connect()).record.toDoc()
  const saved = (name: string, extra: Partial<SavedProfile> = {}): SavedProfile => {
    const { macros: _, ...slot } = doc.slots[0]
    return { name, mode: doc.gamepad_mode, slot, ...extra }
  }
  return { t, session, original: doc, saved }
}

const writes = (t: DemoTransport) => t.log.filter(([cmd]) => [CMD_WRITE, CMD_MACRO_WRITE, CMD_COMMIT].includes(cmd)).length

describe('perfil do jogo', () => {
  const before = vi.fn(async () => {})
  beforeEach(() => before.mockClear())

  it('grava no Perfil 3 e ativa, sem tocar nos outros', async () => {
    const { session, original, saved } = await connected()
    const { snap, written } = await session.applyGameProfile(saved('Fazenda'), before)
    const doc = snap.record.toDoc()
    expect(written).toBe(true)
    expect(doc.cur_slot).toBe(2)
    expect(doc.slots[2].name).toBe('Fazenda')
    expect(doc.slots[0]).toEqual(original.slots[0])
    expect(before).toHaveBeenCalledOnce()
    expect((await session.readConfig()).record.toDoc()).toEqual(doc)
  })

  it('já igual: não grava nem pede backup', async () => {
    const { t, session, saved } = await connected()
    const game = saved('Fazenda', { macros: [macro] })
    await session.applyGameProfile(game, before)
    const count = writes(t)
    before.mockClear()
    expect((await session.applyGameProfile(game, before)).written).toBe(false)
    expect(writes(t)).toBe(count)
    expect(before).not.toHaveBeenCalled()
  })

  it('só o perfil ativo mudou: volta para o 3', async () => {
    const { t, session, saved } = await connected()
    await session.applyGameProfile(saved('Fazenda'), before)
    // como se o botão de perfil tivesse sido apertado: o cur_slot fica no byte 18 do registro
    t.cfg[18] = 0
    t.pending[18] = 0
    const { snap, written } = await session.applyGameProfile(saved('Fazenda'), before)
    expect(written).toBe(true)
    expect(snap.record.toDoc().cur_slot).toBe(2)
  })

  it('sem macros no perfil salvo, saem as do jogo anterior', async () => {
    const { session, saved } = await connected()
    const a = await session.applyGameProfile(saved('A', { macros: [macro] }), before)
    expect(a.snap.record.toDoc().slots[2].macros.total_cnt).toBe(1)
    const b = await session.applyGameProfile(saved('B'), before)
    expect(b.snap.record.toDoc().slots[2].macros.total_cnt).toBe(0)
  })

  it('outro modo: recusa sem gravar', async () => {
    const { t, session, saved } = await connected()
    await expect(session.applyGameProfile(saved('X', { mode: 1 }), before)).rejects.toThrow('modo')
    expect(before).not.toHaveBeenCalled()
    expect(writes(t)).toBe(0)
  })
})

describe('volta ao perfil anterior', () => {
  const before = async () => {}

  it('diz qual era o ativo e volta para ele', async () => {
    const { session, saved } = await connected()
    const { previous } = await session.applyGameProfile(saved('Fazenda'), before)
    expect(previous).toBe(0)
    expect(await session.restoreSlot(previous)).toBe(true)
    const doc = (await session.readConfig()).record.toDoc()
    expect(doc.cur_slot).toBe(0)
    expect(doc.slots[2].name).toBe('Fazenda')
  })

  it('perfil trocado no botão durante o jogo: fica o escolhido', async () => {
    const { t, session, saved } = await connected()
    await session.applyGameProfile(saved('Fazenda'), before)
    t.cfg[18] = 1
    t.pending[18] = 1
    const count = writes(t)
    expect(await session.restoreSlot(0)).toBe(false)
    expect(writes(t)).toBe(count)
  })
})
