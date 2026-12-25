import { ConfigRecord } from './config-record'
import { CFG_SIZE } from './packet'
import { copySlot } from './copy-profile'
import { defaultSlot } from './record'

const blank = () => ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE)).toDoc()
const two = () => {
  let doc = defaultSlot({ ...blank(), gamepad_mode: 3 }, 0, 'Corrida')
  doc = defaultSlot(doc, 1, 'Luta')
  doc.slots[0].mapping.A = 'B'
  doc.slots[0].sticks.left_start = 3
  doc.slots[0].sixaxis.flag = 'enabled'
  doc.slots[1].macros.total_cnt = 1
  doc.slots[1].macros.records[0]!.name = 'combo'
  return doc
}

describe('copiar perfil', () => {
  it('copia os ajustes e mantém o nome e as macros do destino', () => {
    const doc = two()
    const out = copySlot(doc, 0, 1)
    const { name, macros, ...settings } = out.slots[1]
    const { name: _n, macros: _m, ...source } = doc.slots[0]
    expect(settings).toEqual(source)
    expect(name).toBe('Luta')
    expect(macros).toEqual(doc.slots[1].macros)
    expect(out.slots[0]).toEqual(doc.slots[0])
    expect(doc.slots[1].mapping.A).toBe('A')
  })

  it('perfil vazio nasce com nome próprio e sem macros antigas', () => {
    const doc = two()
    doc.slots[1].flag = 'off'
    const slot = copySlot(doc, 0, 1).slots[1]
    expect(slot.flag).toBe('enabled')
    expect(slot.name).toBe('Perfil 2')
    expect(slot.macros.total_cnt).toBe(0)
    expect(slot.macros.records[0]!.name).toBe('')
  })

  it('seção apagada na origem não leva lixo para o destino', () => {
    const doc = two()
    doc.slots[0].rumble = { flag: '0xffffffff', left: null, right: null }
    expect(copySlot(doc, 0, 1).slots[1].rumble).toEqual({ flag: '0xffffffff', left: 1, right: 1 })
  })

  it('o resultado passa pela conferência de gravação', () => {
    const base = ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE))
    expect(() => base.withChanges(copySlot(two(), 0, 2))).not.toThrow()
  })
})
