import { DemoTransport } from '../adapters/demo'
import { fromHex, parseBinaryBackup } from './backup'
import { ConfigSession } from './config-session'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

async function open() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, FAST)
  return { t, session, snap: await session.connect() }
}

describe('estado do controle', () => {
  it('lê perfil ativo, bateria e edição', async () => {
    const { t, session } = await open()
    t.battery = 64
    t.cfg[18] = 2
    expect(await session.status()).toEqual({ slot: 2, battery: 64, edition: 0 })
  })

  it('pelo cabo ninguém responde a bateria', async () => {
    const { t, session } = await open()
    t.battery = null
    expect((await session.status()).battery).toBeNull()
  })

  it('leituras ao mesmo tempo não se misturam', async () => {
    const { session, snap } = await open()
    const [status, read] = await Promise.all([session.status(), session.readConfig()])
    expect(status.slot).toBe(0)
    expect(read.record.equals(snap.record)).toBe(true)
  })

  it('gravar não desfaz a troca de perfil feita no botão do controle', async () => {
    const { t, session, snap } = await open()
    const doc = snap.record.toDoc()
    doc.slots[0].name = 'Novo'
    const plan = session.planChanges(snap.record, doc, snap.theme, snap.theme)
    t.cfg[18] = 2
    const out = await session.applyChanges(session.confirm(plan))
    expect(out.record.toDoc().cur_slot).toBe(2)
    expect(out.record.toDoc().slots[0].name).toBe('Novo')
  })
})

describe('backup .bin do u2ctl', () => {
  it('restaura o registro e não mexe nas macros', async () => {
    const { session, snap } = await open()
    const withMacro = await session.saveMacro(snap.record, { slot: 0, index: 0, name: 'x', trigger: 'P1', cycles: 1, intervalMs: 0, steps: [{ ms: 10, buttons: ['A'], ls: [127, 127], rs: [127, 127] }] })
    const doc = snap.record.toDoc()
    doc.slots[0].name = 'DoArquivo'
    const bin = snap.record.withChanges(doc).next.toBytes()
    const backup = parseBinaryBackup(bin)
    expect(backup.macros).toBeNull()
    expect(fromHex(backup.registro)).toEqual(bin)
    const { record } = await session.restore(withMacro, backup)
    expect(record.toDoc().slots[0].name).toBe('DoArquivo')
    expect(record.toDoc().slots[0].macros.records[0]!.max_steps).toBe(1)
  })

  it('recusa arquivo de outro tamanho', () => {
    expect(() => parseBinaryBackup(new Uint8Array(10))).toThrow(/backup/)
  })
})
