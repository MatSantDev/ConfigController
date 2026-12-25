import { CFG_SIZE } from '../domain/packet'
import type { Step } from '../domain/macros'

export interface BackupMacro {
  slot: 0 | 1 | 2
  index: number
  name: string
  trigger: string
  cycles: number | 'loop'
  intervalMs: number
  steps: Step[]
}

export interface Backup {
  formato: 'ultimate2-backup-1'
  tema: number | null
  registro: string
  macros: BackupMacro[]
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
  if (data?.formato !== 'ultimate2-backup-1' || typeof data.registro !== 'string' || !new RegExp(`^[0-9a-f]{${CFG_SIZE * 2}}$`).test(data.registro) || !Array.isArray(data.macros)) {
    throw new Error('Este arquivo não é um backup deste app.')
  }
  return data as Backup
}
