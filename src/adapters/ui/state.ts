// Estado da tela. Edição fica só aqui (staged) até a confirmação; o controle só vê o plano confirmado.
import type { Plan, Snapshot } from '../../application/config-session'
import { applySlot, copySlot } from '../../domain/copy-profile'
import type { ProfileMacro, SavedProfile } from '../../domain/library'
import type { ConfigRecord } from '../../domain/config-record'
import type { ConfigDoc } from '../../domain/types'
import { profileLabel, type ProfileIndex } from '../../domain/values'

interface Status {
  tone: 'info' | 'ok' | 'error'
  text: string
}

export interface State {
  phase: 'idle' | 'busy' | 'ready' | 'review'
  snap: Snapshot | null
  doc: ConfigDoc | null
  theme: number | null
  profile: ProfileIndex
  plan: Plan | null
  status: Status | null
  // há uma cópia de perfil na tela: o salvamento automático espera a revisão
  holdAuto: boolean
  // macros que vieram junto com uma cópia e esperam a gravação, por perfil
  macros: Partial<Record<ProfileIndex, ProfileMacro[]>>
}

// sem macros na origem, o destino fica com as dele
const withMacros = (s: State, to: ProfileIndex, macros: ProfileMacro[] | undefined): State['macros'] => {
  const { [to]: _, ...rest } = s.macros
  return macros?.length ? { ...rest, [to]: macros } : rest
}
const along = (macros: ProfileMacro[] | undefined) => (macros?.length ? ', com as macros' : '')

export type Action =
  | { type: 'busy'; text: string }
  | { type: 'loaded'; snap: Snapshot; text: string }
  | { type: 'failed'; text: string }
  // terminou sem mexer no controle nem nas edições
  | { type: 'done'; text: string }
  | { type: 'disconnected'; text?: string }
  | { type: 'profile'; index: ProfileIndex }
  | { type: 'edit'; fn: (doc: ConfigDoc) => void }
  | { type: 'theme'; theme: number }
  | { type: 'discard' }
  | { type: 'copy'; from: ProfileIndex; to: ProfileIndex; macros?: ProfileMacro[] }
  | { type: 'apply'; saved: SavedProfile }
  | { type: 'review'; plan: Plan }
  | { type: 'cancel' }
  | { type: 'written'; record: ConfigRecord; theme: number | null }

export const initial: State = { phase: 'idle', snap: null, doc: null, theme: null, profile: 0, plan: null, status: null, holdAuto: false, macros: {} }

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'busy':
      return { ...s, phase: 'busy', status: { tone: 'info', text: a.text } }
    case 'loaded':
      return { ...s, phase: 'ready', snap: a.snap, doc: a.snap.record.toDoc(), theme: a.snap.theme, plan: null, status: { tone: 'ok', text: a.text }, holdAuto: false, macros: {} }
    case 'failed':
      return { ...s, phase: s.snap ? 'ready' : 'idle', plan: null, status: { tone: 'error', text: a.text } }
    case 'done':
      return { ...s, phase: 'ready', status: { tone: 'ok', text: a.text } }
    case 'disconnected':
      return { ...initial, status: { tone: 'info', text: a.text ?? 'Desconectado.' } }
    case 'profile':
      return { ...s, profile: a.index }
    case 'edit': {
      if (!s.doc) return s
      // cópia nova a cada edição: o reducer continua puro (StrictMode roda duas vezes)
      const doc = structuredClone(s.doc)
      a.fn(doc)
      return { ...s, doc }
    }
    case 'copy':
      if (!s.doc) return s
      return {
        ...s, phase: 'ready', doc: copySlot(s.doc, a.from, a.to), holdAuto: true, macros: withMacros(s, a.to, a.macros),
        status: { tone: 'info', text: `${profileLabel(a.from)} copiado para o ${profileLabel(a.to)}${along(a.macros)}. Falta revisar e gravar.` },
      }
    case 'apply':
      if (!s.doc) return s
      return {
        ...s, doc: applySlot(s.doc, a.saved.slot, s.profile, a.saved.name), holdAuto: true, macros: withMacros(s, s.profile, a.saved.macros),
        status: { tone: 'info', text: `"${a.saved.name}" aplicado no ${profileLabel(s.profile)}${along(a.saved.macros)}. Falta revisar e gravar.` },
      }
    case 'theme':
      return { ...s, theme: a.theme }
    case 'discard':
      return s.snap ? { ...s, doc: s.snap.record.toDoc(), theme: s.snap.theme, status: { tone: 'info', text: 'Edições descartadas.' }, holdAuto: false, macros: {} } : s
    case 'review':
      return { ...s, phase: 'review', plan: a.plan }
    case 'cancel':
      return { ...s, phase: 'ready', plan: null }
    case 'written':
      if (!s.snap) return s
      return {
        ...s, phase: 'ready', plan: null, snap: { ...s.snap, record: a.record, theme: a.theme }, doc: a.record.toDoc(), theme: a.theme,
        status: { tone: 'ok', text: 'Gravado na flash e conferido na releitura.' }, holdAuto: false, macros: {},
      }
  }
}
