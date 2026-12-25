// Leva os ajustes de um perfil para outro. Nome e macros ficam os do destino: os passos das macros
// moram fora do registro e só são gravados pela aba Macros.
import { defaultSlot } from './record'
import type { ConfigDoc, Slot } from './types'
import { profileLabel, type ProfileIndex } from './values'

const ERASED = '0xffffffff'

export function copySlot(doc: ConfigDoc, from: ProfileIndex, to: ProfileIndex): ConfigDoc {
  const out = structuredClone(doc)
  // perfil vazio ou apagado não devolve as macros que sobraram nele
  const target: Slot = doc.slots[to].flag === 'enabled' ? out.slots[to] : defaultSlot(doc, to, profileLabel(to)).slots[to]
  const next = { ...structuredClone(doc.slots[from]), name: target.name, macros: target.macros }
  const fields = next as unknown as Record<string, { flag?: string }>
  for (const [key, section] of Object.entries(fields)) {
    if (section?.flag === ERASED) fields[key] = { ...(target as unknown as typeof fields)[key], flag: ERASED }
  }
  out.slots[to] = next
  return out
}
