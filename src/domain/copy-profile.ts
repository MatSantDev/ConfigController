// Leva os ajustes de um perfil para outro. No registro as macros ficam as do destino: os passos delas
// moram fora dele, e quem as leva junto é o plano de gravação (config-session.ts).
import { defaultSlot } from './record'
import type { ConfigDoc, Slot } from './types'
import { profileLabel, type ProfileIndex } from './values'

const ERASED = '0xffffffff'

export type SavedSlot = Omit<Slot, 'macros'>

// name ausente = o destino fica com o nome que tinha
export function applySlot(doc: ConfigDoc, source: SavedSlot, to: ProfileIndex, name?: string): ConfigDoc {
  const out = structuredClone(doc)
  // perfil vazio ou apagado não devolve as macros que sobraram nele
  const target: Slot = doc.slots[to].flag === 'enabled' ? out.slots[to] : defaultSlot(doc, to, profileLabel(to)).slots[to]
  const next: Slot = { ...(structuredClone(source) as Slot), flag: 'enabled', name: name ?? target.name, macros: target.macros }
  const fields = next as unknown as Record<string, { flag?: string }>
  for (const [key, section] of Object.entries(fields)) {
    if (key !== 'macros' && section?.flag === ERASED) fields[key] = { ...(target as unknown as typeof fields)[key], flag: ERASED }
  }
  out.slots[to] = next
  return out
}

export const copySlot = (doc: ConfigDoc, from: ProfileIndex, to: ProfileIndex) => applySlot(doc, doc.slots[from], to)
