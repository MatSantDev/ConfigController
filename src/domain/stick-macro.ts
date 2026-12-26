// Botão que move um analógico. O controle ignora os códigos LS_*/RS_* no mapeamento, mas toca macros que movem
// os analógicos: a direção vira uma macro de um passo só, reconhecida depois pelo nome.
import { TRIGGERS, isPresent, triggerName, type Cycles, type MacroDraft } from './macros'
import type { Slot } from './types'
import { InvariantError } from './values'

const STEP_MS = 100
const WAY: Record<string, [string, [number, number]]> = {
  Up: ['cima', [127, 0]], Down: ['baixo', [127, 255]], Left: ['esquerda', [0, 127]], Right: ['direita', [255, 127]],
}

export const isStick = (key: string) => /^[LR]S_(Up|Down|Left|Right)$/.test(key)
// Star e Home não disparam macro
export const canTrigger = (button: string) => button !== 'Star' && TRIGGERS.includes(button)

const split = (key: string) => key.split('_') as ['LS' | 'RS', string]
const macroName = (key: string) => `${split(key)[0]} ${WAY[split(key)[1]]![0]}`
const KEY_OF = new Map(['LS', 'RS'].flatMap((s) => Object.keys(WAY).map((w) => [macroName(`${s}_${w}`), `${s}_${w}`] as const)))

// a macro que o controle toca neste botão
export function macroOf(slot: Slot, button: string): { index: number; name: string } | null {
  const { flag, records, total_cnt } = slot.macros
  if (flag !== 'enabled') return null
  const index = records.findIndex((m, at) => at < total_cnt && isPresent(m) && triggerName(m).replace('Menu', 'Start') === button)
  return index < 0 ? null : { index, name: records[index]!.name }
}

export function stickMacro(slot: Slot, button: string): { index: number; key: string } | null {
  const found = macroOf(slot, button)
  const key = found && slot.macros.records[found.index]!.max_steps === 1 ? KEY_OF.get(found.name) : undefined
  return found && key ? { index: found.index, key } : null
}

export function stickDraft(slot: Slot, n: 0 | 1 | 2, button: string, key: string, cycles: Cycles): MacroDraft {
  if (!canTrigger(button)) throw new InvariantError('Este botão não dispara macro.')
  const index = macroOf(slot, button)?.index ?? slot.macros.records.findIndex((m) => !isPresent(m))
  if (index < 0) throw new InvariantError('As 4 macros deste perfil estão em uso: apague uma na aba Macros.')
  const [stick, way] = split(key)
  const push = WAY[way]![1]
  return {
    slot: n, index, name: macroName(key), trigger: button, cycles, intervalMs: 0,
    steps: [{ ms: STEP_MS, buttons: [], ls: stick === 'LS' ? push : [127, 127], rs: stick === 'RS' ? push : [127, 127] }],
    // o código ignorado deixaria o botão mudo se a macro saísse
    mapping: isStick(slot.mapping[button] as string) ? { [button]: /^P\d$/.test(button) ? 'None' : button } : undefined,
  }
}

export function clearStickDraft(slot: Slot, n: 0 | 1 | 2, button: string, next: string): MacroDraft {
  const found = stickMacro(slot, button)
  if (!found) throw new InvariantError('Este botão não tem macro de analógico.')
  return { slot: n, index: found.index, name: '', trigger: '', cycles: 1, intervalMs: 0, steps: [], mapping: { [button]: next } }
}
