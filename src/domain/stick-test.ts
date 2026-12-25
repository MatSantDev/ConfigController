// Medidas do teste de analógico. Os eixos chegam de -1 a 1, já com o que está gravado no controle aplicado.
export const SECTORS = 36
// abaixo disso o analógico não está sendo girado pela borda
const EDGE_FROM = 0.5
const MARGIN = 2

export const emptyCircle = (): number[] => Array<number>(SECTORS).fill(0)

// maior distância do centro vista em cada fatia da volta
export function addSample(bins: number[], x: number, y: number): number[] {
  const r = Math.hypot(x, y)
  if (r < EDGE_FROM) return bins
  const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1
  const i = Math.floor(turn * SECTORS) % SECTORS
  if (r <= bins[i]!) return bins
  const next = [...bins]
  next[i] = r
  return next
}

// em %; o alcance só vale com a volta completa
export function circleResult(bins: readonly number[]) {
  const seen = bins.filter((r) => r > 0)
  const coverage = Math.round((seen.length / SECTORS) * 100)
  if (seen.length < SECTORS) return { coverage, min: null, avg: null }
  const pct = (v: number) => Math.round(v * 100)
  return { coverage, min: pct(Math.min(...seen)), avg: pct(seen.reduce((a, b) => a + b, 0) / SECTORS) }
}

// na escala da zona morta do controle (0 a 128)
export const suggestDeadZone = (rest: number): number => (rest > 0 ? Math.min(128, Math.ceil(rest * 128) + MARGIN) : 0)
