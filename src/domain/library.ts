// Perfis guardados no app, fora do controle. Sem macros: os passos delas moram na memória do controle.
import { ConfigRecord } from './config-record'
import { applySlot, type SavedSlot } from './copy-profile'
import { CFG_SIZE } from './packet'
import { defaultSlot } from './record'

export interface SavedProfile {
  name: string
  // modo do controle quando foi salvo: os botões mudam de significado entre os modos
  mode: number
  slot: SavedSlot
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
  try {
    blank.withChanges(applySlot(doc, p.slot, 0, p.name))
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
export function upsert(list: readonly SavedProfile[], incoming: readonly SavedProfile[]): SavedProfile[] {
  const byName = new Map(list.map((p) => [p.name, p]))
  for (const p of incoming) byName.set(p.name, p)
  return [...byName.values()]
}
