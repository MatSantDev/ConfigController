// Perfis guardados no app, fora do controle. As macros vão ao lado do perfil, com os passos: no registro só há o cabeçalho delas.
import { ConfigRecord } from './config-record'
import { applySlot, type SavedSlot } from './copy-profile'
import { validMacro, type SavedMacro } from './macro-library'
import { XINPUT_MODE, planMacro } from './macros'
import { CFG_SIZE } from './packet'
import { defaultSlot } from './record'
import { isVirtual, type Virtual } from './virtual'

// macro de um perfil: o lugar dela, de 0 a 3, e o conteúdo
export type ProfileMacro = SavedMacro & { index: number }

export interface SavedProfile {
  name: string
  // modo do controle quando foi salvo: os botões mudam de significado entre os modos
  mode: number
  slot: SavedSlot
  // ausente = salvo sem macros: ao aplicar, ficam as do destino
  macros?: ProfileMacro[]
  // ajustes do controle virtual; ausente = o perfil não mexe neles
  virtual?: Virtual
}

const FORMAT = 'ultimate2-perfis-1'

export const serializeLibrary = (profiles: readonly SavedProfile[]) => JSON.stringify({ formato: FORMAT, perfis: profiles }, null, 2)

// mesmo formato do padrão do app: falta de campo ou tipo trocado quebraria a tela
function sameShape(value: unknown, model: unknown): boolean {
  if (Array.isArray(model)) return Array.isArray(value) || typeof value === 'string'
  if (typeof model === 'object' && model !== null) {
    return typeof value === 'object' && value !== null && Object.entries(model).every(([k, m]) => sameShape((value as Record<string, unknown>)[k], m))
  }
  // float de memória apagada é lido como null
  return typeof value === typeof model || (value === null && typeof model === 'number')
}

function valid(p: SavedProfile): boolean {
  const blank = ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE))
  const doc = defaultSlot(blank.toDoc(), 0, 'x')
  const { macros: _, ...model } = doc.slots[0]
  if (typeof p?.name !== 'string' || !p.name || p.name.length > 16 || typeof p.mode !== 'number' || !sameShape(p.slot, model)) return false
  if (p.virtual !== undefined && !isVirtual(p.virtual)) return false
  try {
    blank.withChanges(applySlot(doc, p.slot, 0, p.name))
    if (p.macros !== undefined) {
      if (!Array.isArray(p.macros) || !p.macros.every(validMacro)) return false
      p.macros.reduce((d, m) => planMacro(d, { ...m, slot: 0 }).next, { ...doc, gamepad_mode: XINPUT_MODE })
    }
    return true
  } catch {
    return false
  }
}

export function parseLibrary(text: string): SavedProfile[] {
  let data: { formato?: unknown; perfis?: unknown }
  try {
    data = JSON.parse(text) as typeof data
  } catch {
    data = {}
  }
  if (data?.formato !== FORMAT || !Array.isArray(data.perfis)) throw new Error('Este não é um arquivo de perfis deste app.')
  const profiles = data.perfis as SavedProfile[]
  const bad = profiles.find((p) => !valid(p))
  if (bad !== undefined) throw new Error(`O perfil "${String(bad?.name)}" está incompleto ou tem valor inválido.`)
  return profiles
}

// mesmo nome substitui no lugar
export function upsert<T extends { name: string }>(list: readonly T[], incoming: readonly T[]): T[] {
  const byName = new Map(list.map((p) => [p.name, p]))
  for (const p of incoming) byName.set(p.name, p)
  return [...byName.values()]
}
