// Texto da bandeja e aviso de bateria baixa.
export const LOW = 20
// só rearma depois de recarregar um pouco: oscilar em torno de 20% não repete o aviso
const REARM = 30

export function batteryLabel(level, { charging, hoursLeft } = {}) {
  if (level === null) return 'Bateria: sem leitura'
  const extra = charging ? ' · carregando' : !hoursLeft ? '' : hoursLeft < 1 ? ' · menos de 1 h' : ` · cerca de ${Math.round(hoursLeft)} h`
  return `Bateria: ${level}%${extra}`
}

export function lowWarning(level, warned) {
  if (level === null) return { warn: false, warned }
  if (level <= LOW) return { warn: !warned, warned: true }
  return { warn: false, warned: warned && level <= REARM }
}
