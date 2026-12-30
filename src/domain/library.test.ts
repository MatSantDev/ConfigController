import { ConfigRecord } from './config-record'
import { CFG_SIZE } from './packet'
import { applySlot } from './copy-profile'
import { parseLibrary, serializeLibrary, upsert, type SavedProfile } from './library'
import { defaultSlot } from './record'

const blank = () => ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE)).toDoc()
const doc = () => defaultSlot({ ...blank(), gamepad_mode: 3 }, 0, 'Corrida')
const saved = (name = 'Corrida'): SavedProfile => {
  const { macros: _, ...slot } = doc().slots[0]
  return { name, mode: 3, slot }
}

describe('biblioteca de perfis', () => {
  it('salva e lê de volta, sem as macros', () => {
    expect(parseLibrary(serializeLibrary([saved()]))).toEqual([saved()])
    expect(serializeLibrary([saved()])).not.toContain('macros')
  })

  it('recusa arquivo que não é da biblioteca ou traz valor fora da faixa', () => {
    expect(() => parseLibrary('oi')).toThrow('não é um arquivo de perfis')
    expect(() => parseLibrary('{"formato":"outro"}')).toThrow('não é um arquivo de perfis')
    const bad = saved()
    bad.slot.sticks.left_start = 999
    expect(() => parseLibrary(serializeLibrary([bad]))).toThrow('Corrida')
    const missing = saved()
    delete (missing.slot as Partial<SavedProfile['slot']>).mapping
    expect(() => parseLibrary(serializeLibrary([missing]))).toThrow('Corrida')
  })

  it('guarda as macros com os passos e recusa macro inválida', () => {
    const step = { ms: 50, buttons: ['A'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }
    const macro = { index: 0, name: '', trigger: 'P1', cycles: 'loop' as const, intervalMs: 0, steps: [step] }
    const ok = { ...saved(), macros: [macro] }
    expect(parseLibrary(serializeLibrary([ok]))).toEqual([ok])
    const bad = [
      [{ ...macro, index: 4 }], [{ ...macro, steps: [] }], [{ ...macro, steps: [{ ...step, ms: -1 }] }],
      [macro, { ...macro, index: 1 }], 'x' as never,
    ]
    for (const macros of bad) expect(() => parseLibrary(serializeLibrary([{ ...saved(), macros }]))).toThrow('Corrida')
  })

  it('mesmo nome substitui, nome novo entra', () => {
    const list = upsert([saved()], [saved('Luta'), { ...saved(), mode: 0 }])
    expect(list.map((p) => [p.name, p.mode])).toEqual([['Corrida', 0], ['Luta', 3]])
  })

  it('aplicar usa o nome salvo e mantém as macros do destino', () => {
    let base = defaultSlot(doc(), 1, 'Outro')
    base.slots[1].macros.total_cnt = 1
    const out = applySlot(base, saved().slot, 1, 'Corrida')
    expect(out.slots[1].name).toBe('Corrida')
    expect(out.slots[1].macros.total_cnt).toBe(1)
  })
})

it('guarda os ajustes do controle virtual e recusa valor fora da faixa', () => {
  const blank = ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE))
  const { macros: _, ...slot } = defaultSlot(blank.toDoc(), 0, 'x').slots[0]
  const profile = { name: 'Corrida', mode: 2, slot, virtual: { dpad: true, lx: 0, ly: 15, rx: 0, ry: 0 } }
  expect(parseLibrary(serializeLibrary([profile]))[0]!.virtual).toEqual(profile.virtual)
  expect(() => parseLibrary(serializeLibrary([{ ...profile, virtual: { ...profile.virtual, ly: 80 } }]))).toThrow('Corrida')
})
