// Bibliotecas de perfis e de macros no localStorage, com aviso às telas abertas quando mudam.
import { useSyncExternalStore } from 'react'
import { parseGames, serializeGames } from '../../domain/games'
import { parseLibrary, serializeLibrary, upsert } from '../../domain/library'
import { parseMacros, serializeMacros } from '../../domain/macro-library'

function createStore<T extends { name: string }>(key: string, parse: (text: string) => T[], serialize: (list: readonly T[]) => string) {
  const listeners = new Set<() => void>()
  let cache: { raw: string | null; list: T[] } = { raw: null, list: [] }

  // a mesma lista enquanto o texto guardado não muda
  function read(): T[] {
    const raw = localStorage.getItem(key)
    if (raw === cache.raw) return cache.list
    let list: T[] = []
    try {
      if (raw) list = parse(raw)
    } catch {
      // guarda uma cópia: o próximo salvar escreveria por cima do que não deu para ler
      localStorage.setItem(`${key}-ilegivel`, raw as string)
    }
    cache = { raw, list }
    return list
  }

  function write(list: readonly T[]) {
    localStorage.setItem(key, serialize(list))
    for (const l of listeners) l()
  }

  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => void listeners.delete(l)
  }

  return {
    read,
    write,
    // passa pelo mesmo exame de um arquivo importado: nada inválido entra na lista
    add: (text: string) => write(upsert(read(), parse(text))),
    remove: (item: T) => write(read().filter((x) => x.name !== item.name)),
    use: () => useSyncExternalStore(subscribe, read),
  }
}

export const profileStore = createStore('biblioteca', parseLibrary, serializeLibrary)
export const macroStore = createStore('biblioteca-macros', parseMacros, serializeMacros)
export const gameStore = createStore('biblioteca-jogos', parseGames, serializeGames)

// o que vai dentro do arquivo de backup
export const collectLibraries = () => ({ perfis: profileStore.read(), macros: macroStore.read() })
export type Libraries = ReturnType<typeof collectLibraries>

// null = o arquivo não traz bibliotecas; valor inválido lança
export function parseLibraries(raw: unknown): Libraries | null {
  if (raw === undefined || raw === null) return null
  const { perfis, macros } = raw as Libraries
  const out = { perfis: parseLibrary(serializeLibrary(perfis)), macros: parseMacros(serializeMacros(macros)) }
  return out.perfis.length + out.macros.length ? out : null
}

const missing = <T extends { name: string }>(have: readonly T[], incoming: readonly T[]) => incoming.filter((x) => !have.some((h) => h.name === x.name))

// só entram as que faltam: um backup antigo não passa por cima do que já está neste PC
export function mergeLibraries({ perfis, macros }: Libraries): number {
  const profiles = missing(profileStore.read(), perfis)
  const news = missing(macroStore.read(), macros)
  if (profiles.length) profileStore.write([...profileStore.read(), ...profiles])
  if (news.length) macroStore.write([...macroStore.read(), ...news])
  return profiles.length + news.length
}
