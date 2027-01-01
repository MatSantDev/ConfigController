import { MAX_STEPS, STEP_BUTTONS, encodeSteps, type Step } from './macros'

export interface Turbo {
  button: string
  // toques por segundo
  hz: number
}

export interface AppMacro {
  name: string
  // 1 ou 2 botões segurados juntos
  trigger: string[]
  mode: 'once' | 'hold' | 'toggle'
  intervalMs: number
  steps: Step[]
}

export type StickUse = 'none' | 'mouse' | 'scroll' | 'wasd' | 'arrows'

// o controle como teclado e mouse: o que cada entrada aperta e o que cada analógico faz
export interface KeyMap {
  buttons: Partial<Record<string, string>>
  left: StickUse
  right: StickUse
  // mouse e rolagem, de 1 a SPEED_MAX
  speed: number
}

const same = (ids: string[]) => ids.map((id) => [id, id] as const)

// o que uma entrada pode apertar: o nome que vai à ponte e o da tela
export const OUTPUTS: ReadonlyArray<readonly [string, string]> = [
  ['MouseLeft', 'Clique esquerdo'], ['MouseRight', 'Clique direito'], ['MouseMiddle', 'Clique do meio'],
  ...same([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'1234567890', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)]),
  ['Up', 'Seta para cima'], ['Down', 'Seta para baixo'], ['Left', 'Seta para a esquerda'], ['Right', 'Seta para a direita'],
  ['Space', 'Espaço'], ['Enter', 'Enter'], ['Escape', 'Esc'], ['Tab', 'Tab'], ['Backspace', 'Backspace'],
  ['Shift', 'Shift'], ['Ctrl', 'Ctrl'], ['Alt', 'Alt'], ['Win', 'Windows'],
  ['Insert', 'Insert'], ['Delete', 'Delete'], ['Home', 'Home'], ['End', 'End'], ['PageUp', 'Page Up'], ['PageDown', 'Page Down'],
]

export const STICK_USES: ReadonlyArray<readonly [StickUse, string]> = [
  ['none', 'nada'], ['mouse', 'mouse'], ['scroll', 'rolagem'], ['wasd', 'W A S D'], ['arrows', 'setas'],
]

export const SPEED_MAX = 10

export const PRESETS: { desktop: KeyMap; game: KeyMap } = {
  desktop: {
    left: 'mouse', right: 'scroll', speed: 5,
    buttons: {
      A: 'MouseLeft', B: 'MouseRight', X: 'Enter', Y: 'Backspace', LB: 'Alt', RB: 'Tab', LT: 'Shift', RT: 'Ctrl',
      Up: 'Up', Down: 'Down', Left: 'Left', Right: 'Right', Select: 'Escape', Start: 'Win', R3: 'MouseMiddle',
    },
  },
  game: {
    left: 'wasd', right: 'mouse', speed: 5,
    buttons: {
      A: 'Space', B: 'C', X: 'E', Y: 'R', LB: 'Q', RB: 'F', LT: 'MouseRight', RT: 'MouseLeft',
      Up: '1', Right: '2', Down: '3', Left: '4', Select: 'Tab', Start: 'Escape', L3: 'Shift', R3: 'MouseMiddle',
    },
  },
}

// Ajustes do controle virtual. lx, ly, rx, ry: quanto (0 a 50%) se ignora do desvio naquele eixo.
export interface Virtual {
  dpad: boolean
  lx: number
  ly: number
  rx: number
  ry: number
  turbo?: Turbo[]
  macros?: AppMacro[]
  // ausente = Xbox 360
  mode?: 'xbox' | 'keys'
  keys?: KeyMap
}

export const AXIS_MAX = 50
export const TURBO_MAX = 20
export const MACROS_MAX = 50

const whole = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max
const isButton = (b: unknown) => STEP_BUTTONS.includes(b as string)

const validTurbo = (t: Turbo) => isButton(t?.button) && whole(t.hz, 1, TURBO_MAX)

export function validAppMacro(m: AppMacro): boolean {
  if (typeof m?.name !== 'string' || !m.name || m.name.length > 16) return false
  if (!Array.isArray(m.trigger) || !whole(m.trigger.length, 1, 2) || !m.trigger.every(isButton) || new Set(m.trigger).size !== m.trigger.length) return false
  if (!['once', 'hold', 'toggle'].includes(m.mode) || !whole(m.intervalMs, 0, 0xffff)) return false
  if (!Array.isArray(m.steps) || !whole(m.steps.length, 1, MAX_STEPS)) return false
  try {
    encodeSteps(m.steps)
    return true
  } catch {
    return false
  }
}

const isStickUse = (v: unknown) => STICK_USES.some(([id]) => id === v)

function validKeys(k: KeyMap): boolean {
  if (typeof k?.buttons !== 'object' || k.buttons === null || !isStickUse(k.left) || !isStickUse(k.right) || !whole(k.speed, 1, SPEED_MAX)) return false
  return Object.entries(k.buttons).every(([input, output]) => isButton(input) && OUTPUTS.some(([id]) => id === output))
}

// dois gatilhos que disparariam juntos, ou turbo num botão de gatilho
export function conflict({ turbo = [], macros = [] }: Pick<Virtual, 'turbo' | 'macros'>): string | null {
  for (const [i, a] of macros.entries()) {
    for (const b of macros.slice(i + 1)) {
      const [small, big] = a.trigger.length <= b.trigger.length ? [a, b] : [b, a]
      if (!small.trigger.every((x) => big.trigger.includes(x))) continue
      return small.trigger.length === big.trigger.length
        ? `"${a.name}" e "${b.name}" usam o mesmo gatilho.`
        : `O gatilho de "${small.name}" está contido no de "${big.name}".`
    }
  }
  const taken = macros.find((m) => turbo.some((t) => m.trigger.includes(t.button)))
  if (taken) return `Um botão do gatilho de "${taken.name}" já tem turbo.`
  return new Set(turbo.map((t) => t.button)).size !== turbo.length ? 'Um botão aparece duas vezes no turbo.' : null
}

export function isVirtual(value: unknown): value is Virtual {
  const v = value as Virtual | null
  if (typeof v?.dpad !== 'boolean' || ![v.lx, v.ly, v.rx, v.ry].every((n) => whole(n, 0, AXIS_MAX))) return false
  if (v.turbo !== undefined && !(Array.isArray(v.turbo) && v.turbo.every(validTurbo))) return false
  if (v.macros !== undefined && !(Array.isArray(v.macros) && v.macros.length <= MACROS_MAX && v.macros.every(validAppMacro))) return false
  if (v.mode !== undefined && v.mode !== 'xbox' && v.mode !== 'keys') return false
  if (v.keys !== undefined && !validKeys(v.keys)) return false
  return conflict(v) === null
}

// a mesma conta de bridge/Mapping.cs, para o desenho: v de -1 a 1
export function axis(v: number, percent: number): number {
  const limit = percent / 100
  if (!limit) return v
  const size = Math.min(Math.abs(v), 1)
  return size <= limit ? 0 : Math.sign(v) * ((size - limit) / (1 - limit))
}
