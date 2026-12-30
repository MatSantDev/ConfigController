// Ajustes do controle virtual. lx, ly, rx, ry: quanto (0 a 50%) se ignora do desvio naquele eixo.
export interface Virtual {
  dpad: boolean
  lx: number
  ly: number
  rx: number
  ry: number
}

export const AXIS_MAX = 50

export function isVirtual(value: unknown): value is Virtual {
  const v = value as Virtual | null
  return typeof v?.dpad === 'boolean' && [v.lx, v.ly, v.rx, v.ry].every((n) => Number.isInteger(n) && n >= 0 && n <= AXIS_MAX)
}

// a mesma conta de bridge/Mapping.cs, para o desenho: v de -1 a 1
export function axis(v: number, percent: number): number {
  const limit = percent / 100
  if (!limit) return v
  const size = Math.min(Math.abs(v), 1)
  return size <= limit ? 0 : Math.sign(v) * ((size - limit) / (1 - limit))
}
