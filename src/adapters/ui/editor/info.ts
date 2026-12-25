// textos sobre o controle usados pelo editor, pela revisão e pela tela principal
import type { Snapshot } from '../../../application/config-session'
import type { ConfigDoc } from '../../../domain/types'
import { profileIndex, profileLabel } from '../../../domain/values'

export const THEME_LABEL: Readonly<Record<number, string>> = { 2: 'Dinâmico', 3: 'Anel de fogo', 4: 'Cor fixa', 5: 'Desligado' }
export const themeLabel = (t: number | null) => THEME_LABEL[t ?? -1] ?? 'desconhecido'
export const firmware = ({ info }: Snapshot) => `${(info.firmware / 100).toFixed(2)}${info.beta ? ` beta ${info.beta}` : ''}`

export const activeProfile = (doc: ConfigDoc) => (doc.cur_slot < 3 ? profileLabel(profileIndex(doc.cur_slot)) : 'padrão (sem perfil custom)')
