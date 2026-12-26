// Prévia da macro: em que passo ela está depois de tantos ms, e como o passo aparece no desenho.
import { IDLE, type LiveInput, type LivePart } from './live-input'
import type { Cycles, Step } from './macros'

// 'pause' = intervalo entre repetições
export type PlayPoint = { index: number; offset: number } | 'pause' | 'end'

export function playAt(steps: readonly Step[], cycles: Cycles, intervalMs: number, elapsed: number): PlayPoint {
  const total = steps.reduce((sum, s) => sum + s.ms, 0)
  const period = total + intervalMs
  // também pega NaN, de um campo apagado
  if (!steps.length || !(period > 0)) return 'end'
  const turn = Math.floor(elapsed / period)
  const last = cycles === 'loop' ? Infinity : cycles - 1
  if (turn > last) return 'end'
  let offset = elapsed - turn * period
  if (offset >= total) return turn === last ? 'end' : 'pause'
  let index = 0
  while (offset >= steps[index]!.ms) offset -= steps[index++]!.ms
  return { index, offset }
}

const axis = (v: number) => (v === 127 ? 0 : (v - 127.5) / 127.5)

export function stepInput({ buttons, ls, rs }: Step): LiveInput {
  return {
    pressed: buttons.filter((b): b is LivePart => b !== 'LT' && b !== 'RT'),
    lt: buttons.includes('LT') ? 1 : IDLE.lt,
    rt: buttons.includes('RT') ? 1 : IDLE.rt,
    left: [axis(ls[0]), axis(ls[1])],
    right: [axis(rs[0]), axis(rs[1])],
  }
}
