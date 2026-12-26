// Histórico das medições de drift, com a zona morta que estava gravada na hora.
export interface DriftEntry {
  t: number
  // maior desvio parado, de 0 a 1
  left: number
  right: number
  // null = sem conexão com a configuração, não dá para saber
  dead: { left: number; right: number } | null
}

const FORMAT = 'ultimate2-drift-1'
const KEEP = 200
// parado não chega aqui nem com drift forte: alguém mexeu no analógico
export const TOUCHED = 0.5

export const addDrift = (list: readonly DriftEntry[], entry: DriftEntry): DriftEntry[] => [...list, entry].slice(-KEEP)
export const serializeDrift = (list: readonly DriftEntry[]) => JSON.stringify({ formato: FORMAT, medicoes: list })

const pair = (v: unknown) => {
  const p = v as { left?: unknown; right?: unknown } | null
  return typeof p === 'object' && p !== null && Number.isFinite(p.left) && Number.isFinite(p.right)
}

export function parseDrift(text: string): DriftEntry[] {
  const data = JSON.parse(text) as { formato?: unknown; medicoes?: unknown } | null
  const list = data?.formato === FORMAT && Array.isArray(data.medicoes) ? (data.medicoes as DriftEntry[]) : null
  if (!list?.every((e) => pair(e) && Number.isFinite(e.t) && (e.dead === null || pair(e.dead)))) throw new Error('Histórico de drift ilegível.')
  return list
}

// a zona morta faz o drift aparecer como zero
export const comparable = ({ dead }: DriftEntry) => dead !== null && dead.left === 0 && dead.right === 0
