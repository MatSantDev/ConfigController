// O turbo é do controle e não aparece na config: só dá pra perceber pelos apertos repetidos que chegam.
const WINDOW_MS = 1000
// um dedo dificilmente passa disso
const MIN_PRESSES = 8

export const pressesIn = (times: readonly number[], now: number): number[] => times.filter((t) => now - t <= WINDOW_MS)

export const isTurbo = (recent: readonly number[]): boolean => recent.length >= MIN_PRESSES

// segurado esse tempo todo sem repetir: o turbo foi desligado
export const STEADY_MS = 1000

// Botões que podem ter gerado uma saída. No controle só chega a saída (um R4 mapeado para A aparece como A),
// então com mais de um candidato só a pessoa sabe qual foi. mapping é o que está gravado; null = sem perfil.
export function turboSources(mapping: Readonly<Record<string, string | null>> | null, output: string): string[] {
  if (!mapping) return [output]
  return Object.keys(mapping).filter((b) => b !== 'flag' && mapping[b]?.split('+').includes(output))
}
