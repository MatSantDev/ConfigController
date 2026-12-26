// Porta do ultimate2/macros.py. Os passos ficam numa área de flash separada do registro:
// 4 KB por macro, 10 bytes por passo. Só o modo XInput é seguro de gravar (docs/PROTOCOL.md).
import { KEYCODES } from './record'
import type { ConfigDoc, MacroRecord } from './types'
import { InvariantError } from './values'

export const MACRO_AREA = 4096
export const MACRO_CHUNK = 32
export const STEP_SIZE = 10
export const MAX_STEPS = 200
export const XINPUT_MODE = 3
export const LOOP = 0xffffffff

export type Cycles = number | 'loop'
// 0 também repete até apertar de novo (conferido no controle real)
export const cyclesOf = (n: number): Cycles => (n === LOOP || n === 0 ? 'loop' : n)

export interface Step {
  ms: number
  buttons: string[]
  ls: [number, number]
  rs: [number, number]
  trigger_value?: number
}

export interface MacroDraft {
  slot: 0 | 1 | 2
  index: number
  name: string
  trigger: string
  cycles: Cycles
  intervalMs: number
  steps: Step[]
  // função que um botão passa a ter junto com a gravação da macro
  mapping?: Record<string, string>
}

const CODES = new Map(Object.entries(KEYCODES).map(([code, name]) => [name, Number(code)]))
// nomes que cabem nos 16 bits de um passo
export const STEP_BUTTONS = Object.entries(KEYCODES).filter(([c]) => Number(c) > 0 && Number(c) <= 0x8000).map(([, n]) => n)
export const TRIGGERS = ['A', 'B', 'X', 'Y', 'Up', 'Down', 'Left', 'Right', 'LB', 'RB', 'LT', 'RT', 'L3', 'R3',
  'Select', 'Start', 'Menu', 'P1', 'P2', 'P3', 'P4']

const whole = (v: number, max: number) => Number.isInteger(v) && v >= 0 && v <= max

export function encodeSteps(steps: readonly Step[]): Uint8Array {
  const out = new Uint8Array(steps.length * STEP_SIZE)
  const v = new DataView(out.buffer)
  steps.forEach((s, n) => {
    if (!whole(s.ms, 0xffff)) throw new InvariantError(`passo ${n + 1}: o tempo vai de 0 a 65535 ms`)
    if (![...s.ls, ...s.rs].every((x) => whole(x, 255))) throw new InvariantError(`passo ${n + 1}: analógico vai de 0 a 255`)
    const keys = [...new Set(s.buttons)].reduce((sum, b) => {
      if (!STEP_BUTTONS.includes(b)) throw new InvariantError(`passo ${n + 1}: botão ${b} não pode entrar em macro`)
      return sum + (CODES.get(b) as number)
    }, 0)
    const at = n * STEP_SIZE
    v.setUint16(at, s.ms, true)
    v.setUint16(at + 2, keys, true)
    v.setUint16(at + 4, s.trigger_value ?? 0, true)
    v.setUint16(at + 6, (s.ls[1] << 8) | s.ls[0], true)
    v.setUint16(at + 8, (s.rs[1] << 8) | s.rs[0], true)
  })
  return out
}

export function decodeSteps(data: Uint8Array): Step[] {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return Array.from({ length: Math.floor(data.length / STEP_SIZE) }, (_, n) => {
    const at = n * STEP_SIZE
    const keys = v.getUint16(at + 2, true)
    const trigger = v.getUint16(at + 4, true)
    const ls = v.getUint16(at + 6, true)
    const rs = v.getUint16(at + 8, true)
    const step: Step = {
      ms: v.getUint16(at, true),
      buttons: STEP_BUTTONS.filter((b) => keys & (CODES.get(b) as number)),
      ls: [ls & 0xff, ls >> 8],
      rs: [rs & 0xff, rs >> 8],
    }
    if (trigger) step.trigger_value = trigger
    return step
  })
}

// macro que o controle realmente toca: ligada num botão válido e com passos
export const isPresent = (m: MacroRecord) => TRIGGERS.includes(KEYCODES[Number(m.key_map)] ?? '') && m.max_steps > 0 && m.max_steps <= MAX_STEPS
export const triggerName = (m: MacroRecord) => KEYCODES[Number(m.key_map)] ?? 'None'

export function planMacro(doc: ConfigDoc, draft: MacroDraft): { next: ConfigDoc; bytes: Uint8Array } {
  const { slot, index, steps } = draft
  if (doc.gamepad_mode !== XINPUT_MODE) throw new InvariantError('Macros só podem ser gravadas com o controle em modo XInput (Windows).')
  if (doc.slots[slot].flag !== 'enabled') throw new InvariantError('Este perfil está vazio: crie o perfil antes de gravar macros.')
  if (!whole(index, 3)) throw new InvariantError('Cada perfil tem 4 macros.')
  if (steps.length > MAX_STEPS) throw new InvariantError(`Uma macro tem no máximo ${MAX_STEPS} passos.`)
  const bytes = encodeSteps(steps)

  const next = structuredClone(doc)
  const macros = next.slots[slot].macros
  const record = macros.records[index] as MacroRecord
  if (steps.length) {
    if (!TRIGGERS.includes(draft.trigger)) throw new InvariantError('Escolha o botão que dispara a macro.')
    const cycles = draft.cycles === 'loop' ? LOOP : draft.cycles
    if (cycles < 1 || !whole(cycles, LOOP)) throw new InvariantError('As repetições começam em 1.')
    if (!whole(draft.intervalMs, 0xffff)) throw new InvariantError('O intervalo vai de 0 a 65535 ms.')
    Object.assign(record, {
      name: draft.name.slice(0, 16), key_map: `0x${(CODES.get(draft.trigger) as number).toString(16).padStart(8, '0')}`,
      max_steps: steps.length, offset: index * MACRO_AREA, cycles_num: cycles, interval_ms: draft.intervalMs,
    })
  } else {
    Object.assign(record, { name: '', key_map: '0x00000000', max_steps: 0, offset: 0, cycles_num: 0, interval_ms: 0 })
  }
  Object.assign(next.slots[slot].mapping, draft.mapping)
  record.gamepad_mode = doc.gamepad_mode
  record.special_flag = 0
  macros.flag = 'enabled'

  const used = macros.records.map((m, i) => ({ m, i })).filter(({ m }) => isPresent(m))
  if (new Set(used.map(({ m }) => m.key_map)).size !== used.length) throw new InvariantError('Duas macros usam o mesmo botão.')
  // o firmware só toca as macros 0 até total_cnt - 1
  macros.total_cnt = used.reduce((max, { i }) => Math.max(max, i + 1), 0)
  return { next, bytes }
}
