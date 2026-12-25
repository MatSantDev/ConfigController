import { demoRecord } from '../adapters/demo'
import { ledFrame } from './led'
import { decode, encode } from './record'
import { changeProblem } from './values'

const PR = 224 + 4 + 4 * 18

describe('combos de botões', () => {
  it('grava "A+B" como a soma dos bits e lê de volta', () => {
    const base = demoRecord()
    const doc = decode(base)
    doc.slots[0].mapping.P1 = 'A+B'
    const { record } = encode(doc, base)
    expect(new DataView(record.buffer).getUint32(PR, true)).toBe(0x3000)
    expect(decode(record).slots[0].mapping.P1).toBe('A+B')
    expect(changeProblem('slots/0/mapping/P1', 'A+B')).toBeNull()
  })

  it('não combina o que o controle não combina', () => {
    expect(changeProblem('slots/0/mapping/P1', 'A+Home')).toMatch(/desconhecida/)
    expect(changeProblem('slots/0/mapping/P1', 'A+A')).toMatch(/desconhecida/)
  })
})

describe('prévia dos LEDs', () => {
  const slot = () => decode(demoRecord()).slots[0]

  it('cor fixa usa as 24 cores do perfil e desligado apaga', () => {
    const s = slot()
    s.led_single.colors[5] = '#ff0000'
    expect(ledFrame(4, s, 0)[5]).toBe('#ff0000')
    expect(ledFrame(4, s, 0)).toHaveLength(24)
    expect(new Set(ledFrame(5, s, 0))).toEqual(new Set([null]))
  })

  it('anel de fogo acende 3 LEDs por anel e gira', () => {
    const s = slot()
    const lit = (t: number) => ledFrame(3, s, t).map((c) => c === s.led_hotwheel.color)
    expect(lit(0).filter(Boolean)).toHaveLength(6)
    expect(lit(0)).not.toEqual(lit(0.5))
  })

  it('dinâmico mistura a cor com o fundo', () => {
    expect(ledFrame(2, slot(), 0)[0]).toMatch(/^#[0-9a-f]{6}$/)
  })
})
