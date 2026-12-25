import { describe, expect, it } from 'vitest'
import { demoRecord } from '../adapters/demo'
import { decodeSteps, encodeSteps, planMacro, type MacroDraft, type Step } from './macros'
import { decode } from './record'

const step = (ms: number, buttons: string[] = []): Step => ({ ms, buttons, ls: [127, 127], rs: [127, 127] })
const draft = (o: Partial<MacroDraft> = {}): MacroDraft => ({
  slot: 0, index: 0, name: 'combo', trigger: 'P1', cycles: 1, intervalMs: 0, steps: [step(40, ['A'])], ...o,
})
const doc = () => decode(demoRecord())

describe('passos de macro', () => {
  it('codifica no formato de 10 bytes do controle', () => {
    expect([...encodeSteps([step(40, ['A', 'RT'])])]).toEqual([40, 0, 0x00, 0xa0, 0, 0, 127, 127, 127, 127])
  })
  it('decodifica o que codificou', () => {
    const steps = [{ ms: 300, buttons: ['X', 'Up'], ls: [0, 127] as [number, number], rs: [127, 255] as [number, number] }]
    const back = decodeSteps(encodeSteps(steps))
    expect(back[0]).toMatchObject({ ms: 300, ls: [0, 127], rs: [127, 255] })
    expect(new Set(back[0]!.buttons)).toEqual(new Set(['X', 'Up']))
  })
})

describe('planMacro', () => {
  it('preenche o registro e a contagem', () => {
    const { next, bytes } = planMacro(doc(), draft({ index: 2, cycles: 'loop' }))
    const m = next.slots[0].macros
    expect(m.total_cnt).toBe(3)
    expect(m.records[2]).toMatchObject({ name: 'combo', key_map: '0x02000000', max_steps: 1, offset: 8192, cycles_num: 0xffffffff, gamepad_mode: 3 })
    expect(bytes.length).toBe(10)
  })
  it('apaga quando não há passos', () => {
    const withMacro = planMacro(doc(), draft()).next
    const { next } = planMacro(withMacro, draft({ steps: [] }))
    expect(next.slots[0].macros.total_cnt).toBe(0)
    expect(next.slots[0].macros.records[0]).toMatchObject({ key_map: '0x00000000', max_steps: 0 })
  })
  it('recusa fora do modo XInput (gravar em outro modo corrompe o controle)', () => {
    const d = doc()
    d.gamepad_mode = 1
    expect(() => planMacro(d, draft())).toThrow(/XInput/)
  })
  it('recusa perfil vazio, mais de 200 passos e botão repetido', () => {
    expect(() => planMacro(doc(), draft({ slot: 1 }))).toThrow(/perfil/i)
    expect(() => planMacro(doc(), draft({ steps: Array(201).fill(step(10)) }))).toThrow(/200/)
    const one = planMacro(doc(), draft()).next
    expect(() => planMacro(one, draft({ index: 1 }))).toThrow(/mesmo botão/)
  })
})
