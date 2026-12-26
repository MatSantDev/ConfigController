import { describe, expect, it } from 'vitest'
import { demoRecord } from '../adapters/demo'
import { decodeSteps, planMacro } from './macros'
import { decode } from './record'
import { clearStickDraft, stickDraft, stickMacro } from './stick-macro'

const doc = () => decode(demoRecord())

describe('direção de analógico por macro', () => {
  it('cria um passo com o analógico no fim do curso, em liga/desliga', () => {
    const d = doc()
    const { next, bytes } = planMacro(d, stickDraft(d.slots[0], 0, 'Up', 'RS_Up', 'loop'))
    expect(decodeSteps(bytes)).toEqual([{ ms: 100, buttons: [], ls: [127, 127], rs: [127, 0] }])
    expect(next.slots[0].macros.records[0]!.cycles_num).toBe(0xffffffff)
    expect(stickMacro(next.slots[0], 'Up')).toEqual({ index: 0, key: 'RS_Up' })
    expect(stickMacro(next.slots[0], 'Down')).toBeNull()
  })
  it('troca o código que o controle ignora pela função normal do botão', () => {
    const d = doc()
    d.slots[0].mapping.Up = 'RS_Up'
    d.slots[0].mapping.P1 = 'LS_Left'
    expect(planMacro(d, stickDraft(d.slots[0], 0, 'Up', 'RS_Up', 'loop')).next.slots[0].mapping.Up).toBe('Up')
    expect(planMacro(d, stickDraft(d.slots[0], 0, 'P1', 'LS_Left', 1)).next.slots[0].mapping.P1).toBe('None')
  })
  it('reaproveita a macro do botão, usa a próxima livre e avisa quando as 4 acabam', () => {
    let d = doc()
    for (const b of ['Up', 'Down', 'Left', 'Right']) d = planMacro(d, stickDraft(d.slots[0], 0, b, 'LS_Up', 'loop')).next
    expect(d.slots[0].macros.total_cnt).toBe(4)
    expect(stickDraft(d.slots[0], 0, 'Left', 'LS_Left', 'loop').index).toBe(2)
    expect(() => stickDraft(d.slots[0], 0, 'A', 'LS_Up', 'loop')).toThrow(/4 macros/)
  })
  it('remove a macro e devolve outra função ao botão', () => {
    const d = doc()
    const on = planMacro(d, stickDraft(d.slots[0], 0, 'Up', 'RS_Up', 'loop')).next
    const { next } = planMacro(on, clearStickDraft(on.slots[0], 0, 'Up', 'B'))
    expect(stickMacro(next.slots[0], 'Up')).toBeNull()
    expect(next.slots[0].mapping.Up).toBe('B')
  })
})
