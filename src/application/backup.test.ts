import { describe, expect, it } from 'vitest'
import { DemoTransport } from '../adapters/demo'
import { parseBackup } from './backup'
import { ConfigSession } from './config-session'

const steps = [{ ms: 50, buttons: ['B'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }]

async function connected() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, { timeoutMs: 20, commitTimeoutMs: 20, settleMs: 0 })
  return { t, session, snap: await session.connect() }
}

describe('backup', () => {
  it('restaura configuração, macros e tema depois de mudanças', async () => {
    const { session, snap } = await connected()
    const withMacro = await session.saveMacro(snap.record, { slot: 0, index: 0, name: 'm', trigger: 'P1', cycles: 1, intervalMs: 0, steps })
    const saved = parseBackup(JSON.stringify(await session.backup(withMacro, 2)))

    const doc = withMacro.toDoc()
    doc.slots[0].mapping.A = 'B'
    const changed = withMacro.withChanges(doc).next
    const gone = await session.saveMacro(changed, { slot: 0, index: 0, name: '', trigger: '', cycles: 1, intervalMs: 0, steps: [] })

    await session.setTheme(5)
    const { record, theme } = await session.restore((await session.readConfig()).record, saved)
    expect(record.toDoc().slots[0].mapping.A).toBe('A')
    expect(await session.readMacro(record.toDoc(), 0, 0)).toEqual(steps)
    expect(theme).toBe(2)
    expect(gone.toDoc().slots[0].macros.total_cnt).toBe(0)
  })
  it('recusa arquivo que não é backup', () => {
    expect(() => parseBackup('{"a":1}')).toThrow(/backup/i)
    expect(() => parseBackup('isto não é json')).toThrow(/backup/i)
  })
})
