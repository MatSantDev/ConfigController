import type { Step } from '../core/domain/macros'
import { STEP_BUTTONS, MAX_STEPS } from '../core/domain/macros'
import { BUTTON_IDS, STICK_THRESHOLD, type InputId, type Snapshot } from './snapshot'

export type Sample = Pick<Step, 'buttons' | 'ls' | 'rs'>

// nome na tela -> nome no protocolo; Home não cabe num passo de macro
export const PROTOCOL_NAME: Partial<Record<InputId, string>> = { View: 'Select', Menu: 'Start', LS: 'L3', RS: 'R3' }

const axis = ({ x, y }: { x: number; y: number }): [number, number] =>
  Math.hypot(x, y) <= STICK_THRESHOLD ? [127, 127] : [Math.round((x + 1) * 127.5), Math.round((y + 1) * 127.5)]

export function toSample(s: Snapshot): Sample {
  const buttons = BUTTON_IDS.filter((id) => s.active.has(id))
    .map((id) => PROTOCOL_NAME[id] ?? id)
    .filter((name) => STEP_BUTTONS.includes(name))
  return { buttons, ls: axis(s.left), rs: axis(s.right) }
}

const isIdle = (s: Sample) => !s.buttons.length && [...s.ls, ...s.rs].every((v) => v === 127)

export function recordSteps(samples: readonly (Sample & { t: number })[]): Step[] {
  const steps: Step[] = samples.slice(0, -1).map(({ t, buttons, ls, rs }, i) => ({
    ms: Math.min(0xffff, Math.round(samples[i + 1]!.t - t)), buttons, ls, rs,
  }))
  while (steps.length && isIdle(steps[0]!)) steps.shift()
  while (steps.length && isIdle(steps[steps.length - 1]!)) steps.pop()
  return steps.slice(0, MAX_STEPS)
}
