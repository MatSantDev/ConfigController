// Jogos cadastrados: o nome do .exe e o perfil da biblioteca que ele usa. O campo se chama name como nas
// bibliotecas, para a lista usar o mesmo armazenamento delas.
export interface GameRule {
  name: string
  profile: string
  // só para mostrar na tela; ausentes em listas antigas
  title?: string
  source?: string
  path?: string
}

const FORMAT = 'ultimate2-jogos-1'

export const serializeGames = (list: readonly GameRule[]) => JSON.stringify({ formato: FORMAT, jogos: list })

export function parseGames(text: string): GameRule[] {
  let data: { formato?: unknown; jogos?: unknown }
  try {
    data = JSON.parse(text) as typeof data
  } catch {
    data = {}
  }
  const list = data?.formato === FORMAT && Array.isArray(data.jogos) ? (data.jogos as GameRule[]) : null
  if (!list?.every((g) => typeof g?.name === 'string' && g.name && typeof g.profile === 'string' && g.profile)) {
    throw new Error('Esta não é uma lista de jogos deste app.')
  }
  return list
}

// o Windows não liga para maiúsculas no nome do arquivo
export const findRule = (list: readonly GameRule[], exe: string) => list.find((g) => g.name.toLowerCase() === exe.toLowerCase())
