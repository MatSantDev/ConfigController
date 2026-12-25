// Texto da bandeja e aviso de bateria baixa.
export const LOW = 20
// só rearma depois de recarregar um pouco: oscilar em torno de 20% não repete o aviso
const REARM = 30

export const batteryLabel = (level) => (level === null ? 'Bateria: sem leitura' : `Bateria: ${level}%`)

export function lowWarning(level, warned) {
  if (level === null) return { warn: false, warned }
  if (level <= LOW) return { warn: !warned, warned: true }
  return { warn: false, warned: warned && level <= REARM }
}
