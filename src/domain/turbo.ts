// O turbo é do controle e não aparece na config: só dá pra perceber pelos apertos repetidos que chegam.
const WINDOW_MS = 1000
// um dedo dificilmente passa disso
const MIN_PRESSES = 8

export const pressesIn = (times: readonly number[], now: number): number[] => times.filter((t) => now - t <= WINDOW_MS)

export const isTurbo = (recent: readonly number[]): boolean => recent.length >= MIN_PRESSES
