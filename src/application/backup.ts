import { CFG_SIZE } from '../domain/packet'
import type { Cycles, Step } from '../domain/macros'

export interface BackupMacro {
  slot: 0 | 1 | 2
  index: number
  name: string
  trigger: string
  cycles: Cycles
  intervalMs: number
  steps: Step[]
}

export interface Backup {
  formato: 'ultimate2-backup-1'
  tema: number | null
  registro: string
  // null = arquivo sem as macros (.bin, ou feito fora do modo XInput): as do controle ficam como estão
  macros: BackupMacro[] | null
  // perfis e macros guardados no PC; só a tela entende o conteúdo
  bibliotecas?: unknown
}

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export const fromHex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16))

export function parseBackup(text: string): Backup {
  let data: Partial<Backup> | null = null
  try {
    data = JSON.parse(text) as Partial<Backup>
  } catch {
    /* tratado abaixo */
  }
  if (data?.formato !== 'ultimate2-backup-1' || typeof data.registro !== 'string' || !new RegExp(`^[0-9a-f]{${CFG_SIZE * 2}}$`).test(data.registro) || !(data.macros === null || Array.isArray(data.macros))) {
    throw new Error('Este arquivo não é um backup deste app.')
  }
  // a versão 0.12.0 escrevia "hold", que o controle toca como liga/desliga
  const macros = data.macros?.map((m) => ((m.cycles as unknown) === 'hold' ? { ...m, cycles: 'loop' as const } : m)) ?? null
  return { ...data, macros, tema: typeof data.tema === 'number' ? data.tema : null } as Backup
}

// registro cru, o formato do `u2ctl backup`
export function parseBinaryBackup(bytes: Uint8Array): Backup {
  if (bytes.length !== CFG_SIZE) throw new Error(`Este arquivo não é um backup: esperado ${CFG_SIZE} bytes.`)
  return { formato: 'ultimate2-backup-1', tema: null, registro: toHex(bytes), macros: null }
}
