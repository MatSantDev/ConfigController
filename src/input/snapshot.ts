export const BUTTON_IDS = [
  'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS',
  'Up', 'Down', 'Left', 'Right', 'Home',
] as const

export type InputId = (typeof BUTTON_IDS)[number] | 'LStick' | 'L4' | 'R4' | 'PL' | 'PR' | 'RStick'

export interface PadLike {
  buttons: readonly { pressed: boolean; value: number }[]
  axes: readonly number[]
  mapping: string
}

export interface Snapshot {
  active: ReadonlySet<InputId>
  left: { x: number; y: number }
  right: { x: number; y: number }
  lt: number
  rt: number
  standard: boolean
}

export const STICK_THRESHOLD = 0.15
export const TRIGGER_THRESHOLD = 0.05

export function readSnapshot(pad: PadLike | null): Snapshot {
  const active = new Set<InputId>()
  const left = { x: pad?.axes[0] ?? 0, y: pad?.axes[1] ?? 0 }
  const right = { x: pad?.axes[2] ?? 0, y: pad?.axes[3] ?? 0 }
  const lt = pad?.buttons[6]?.value ?? 0
  const rt = pad?.buttons[7]?.value ?? 0

  BUTTON_IDS.forEach((id, i) => {
    const button = pad?.buttons[i]
    if (!button) return
    const on = id === 'LT' || id === 'RT' ? button.value > TRIGGER_THRESHOLD : button.pressed
    if (on) active.add(id)
  })
  if (Math.hypot(left.x, left.y) > STICK_THRESHOLD) active.add('LStick')
  if (Math.hypot(right.x, right.y) > STICK_THRESHOLD) active.add('RStick')

  return { active, left, right, lt, rt, standard: pad === null || pad.mapping === 'standard' }
}

export function newlyActive(prev: Snapshot, next: Snapshot): InputId[] {
  return [...next.active].filter((id) => !prev.active.has(id))
}
