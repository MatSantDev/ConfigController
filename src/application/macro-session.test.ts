import { describe, expect, it } from 'vitest'
import { DemoTransport } from '../adapters/demo'
import type { MacroDraft } from '../domain/macros'
import { ConfigSession } from './config-session'

const draft: MacroDraft = {
  slot: 0, index: 1, name: 'pulo', trigger: 'P2', cycles: 1, intervalMs: 0,
  steps: Array.from({ length: 20 }, (_, i) => ({ ms: 40 + i, buttons: ['A'], ls: [127, 127], rs: [127, 127] })),
}

async function connected() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, { timeoutMs: 20, commitTimeoutMs: 20, settleMs: 0 })
  return { t, session, snap: await session.connect() }
}

describe('macros na sessão', () => {
  it('grava os passos e o registro, e lê de volta igual', async () => {
    const { session, snap } = await connected()
    const record = await session.saveMacro(snap.record, draft)
    expect(record.toDoc().slots[0].macros.total_cnt).toBe(2)
    expect(await session.readMacro(record.toDoc(), 0, 1)).toEqual(draft.steps)
  })
  it('não deixa o registro antigo apontando para passos apagados se a escrita falhar', async () => {
    const { t, session, snap } = await connected()
    const first = await session.saveMacro(snap.record, draft)
    t.silent.add(0x103)
    await expect(session.saveMacro(first, draft)).rejects.toThrow()
    t.silent.clear()
    const now = (await session.readConfig()).record.toDoc()
    expect(now.slots[0].macros.records[1]!.max_steps).toBe(0)
  })
})
