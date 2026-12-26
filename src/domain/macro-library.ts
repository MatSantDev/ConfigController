// Macros guardadas no PC. O controle só tem 4 lugares por perfil; aqui cabem quantas a pessoa quiser.
import { MAX_STEPS, TRIGGERS, encodeSteps, type MacroDraft, type Step } from './macros'

export type SavedMacro = Pick<MacroDraft, 'name' | 'trigger' | 'cycles' | 'intervalMs' | 'steps'>

const FORMAT = 'ultimate2-macros-1'

export const serializeMacros = (macros: readonly SavedMacro[]) => JSON.stringify({ formato: FORMAT, macros }, null, 2)

const whole = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const pair = (v: unknown) => Array.isArray(v) && v.length === 2

// o conteúdo; o nome só é obrigatório na biblioteca
export function validMacro(m: SavedMacro): boolean {
  if (typeof m?.name !== 'string' || m.name.length > 16 || !TRIGGERS.includes(m.trigger)) return false
  if (m.cycles !== 'loop' && !whole(m.cycles, 1, 0xfffffffe)) return false
  if (!whole(m.intervalMs, 0, 0xffff) || !Array.isArray(m.steps) || !m.steps.length || m.steps.length > MAX_STEPS) return false
  if (!m.steps.every((s: Step) => Array.isArray(s?.buttons) && pair(s.ls) && pair(s.rs))) return false
  try {
    encodeSteps(m.steps)
    return true
  } catch {
    return false
  }
}

export function parseMacros(text: string): SavedMacro[] {
  let data: { formato?: unknown; macros?: unknown } | null
  try {
    data = JSON.parse(text) as typeof data
  } catch {
    data = null
  }
  if (data?.formato !== FORMAT || !Array.isArray(data.macros)) throw new Error('Este não é um arquivo de macros deste app.')
  const macros = data.macros as SavedMacro[]
  const bad = macros.findIndex((m) => !validMacro(m) || !m.name)
  if (bad >= 0) throw new Error(`A macro "${String(macros[bad]?.name)}" está incompleta ou tem valor inválido.`)
  return macros
}
