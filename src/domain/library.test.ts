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
