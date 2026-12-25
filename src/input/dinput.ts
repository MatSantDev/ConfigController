// Relatório do receptor no modo DInput (2dc8:6012), o único que informa L4, R4, PL e PR.
// Layout do SDL (SDL_hidapi_8bitdo.c), portado do protocol.py de origem. O report id é o byte 0.
import { STICK_THRESHOLD, TRIGGER_THRESHOLD, type InputId, type Snapshot } from './snapshot'

const BUTTONS: (InputId | null)[][] = [
  ['A', 'B', 'PR', 'X', 'Y', 'PL', 'LB', 'RB'],
  [null, null, 'View', 'Menu', 'Home', 'LS', 'RS'],
  ['L4', 'R4'],
]
const HATS: InputId[][] = [['Up'], ['Up', 'Right'], ['Right'], ['Right', 'Down'], ['Down'], ['Down', 'Left'], ['Left'], ['Left', 'Up']]

const axis = (v: number) => Math.max(-1, (v - 128) / 127)

export function parseDinput(r: Uint8Array): { snapshot: Snapshot; battery: number | null } | null {
  if ((r.length !== 12 && r.length !== 34) || ![1, 3, 4].includes(r[0]!)) return null
  const [lx, ly, rx, ry, rtRaw, ltRaw] = r.subarray(2, 8) as unknown as number[]
  const left = { x: axis(lx!), y: axis(ly!) }
  const right = { x: axis(rx!), y: axis(ry!) }
  const rt = rtRaw! / 255
  const lt = ltRaw! / 255
  const active = new Set<InputId>(HATS[r[1]! & 0x0f] ?? [])
  BUTTONS.forEach((names, i) => names.forEach((name, bit) => { if (name && r[8 + i]! & (1 << bit)) active.add(name) }))
  if (lt > TRIGGER_THRESHOLD) active.add('LT')
  if (rt > TRIGGER_THRESHOLD) active.add('RT')
  if (Math.hypot(left.x, left.y) > STICK_THRESHOLD) active.add('LStick')
  if (Math.hypot(right.x, right.y) > STICK_THRESHOLD) active.add('RStick')
  const battery = r.length === 34 ? r[14]! & 0x7f : null
  return { snapshot: { active, left, right, lt, rt, standard: true }, battery: battery !== null && battery <= 100 ? battery : null }
}
