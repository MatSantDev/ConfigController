// Vigia os jogos cadastrados: quando um abre, pede a gravação do perfil dele.
import { execFile } from 'node:child_process'

export const parseTasklist = (csv) => csv.split(/\r?\n/).flatMap((line) => line.match(/^"([^"]+)"/)?.[1] ?? [])

// chcp 65001: sem isso um nome com acento chega na página de código antiga do console e não bate
export const listProcesses = () => new Promise((resolve, reject) => {
  execFile('cmd.exe', ['/d', '/s', '/c', 'chcp 65001>nul && tasklist /FO CSV /NH'], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
    (error, out) => (error ? reject(error) : resolve(parseTasklist(out))))
})

export function nextGame(state, running, listed) {
  const open = new Set(running.map((name) => name.toLowerCase()))
  const seen = listed.filter((name) => open.has(name.toLowerCase()))
  const opened = seen.filter((name) => !state.seen.includes(name)).at(-1)
  return { seen, pending: opened ?? (seen.includes(state.pending) ? state.pending : null) }
}

// voltas de 5 s entre duas tentativas sem controle
const RETRY_TICKS = 6

export function createGameWatcher({ names, processes, apply, restore, notify, onSeen = () => {}, onVirtual = () => {} }) {
  // o perfil que estava ativo antes do primeiro jogo; null = nada a devolver
  let back = null
  let state = { seen: [], pending: null }
  let needsBackup = true
  let busy = false
  // jogos cuja falha já foi avisada: a tentativa se repete, o aviso não
  const warned = new Set()
  // sem controle, cada tentativa abre uma janela oculta: espera um pouco antes da próxima
  let wait = 0
  let last = null

  async function giveBack() {
    if (wait > 0) {
      wait--
      return
    }
    const result = await restore(back)
    if (!result) return
    if (!result.ok) {
      if (result.reason === 'sem-controle') wait = RETRY_TICKS
      if (result.reason !== 'falha') return
      notify('Perfil por jogo', result.message)
    } else if (result.written) notify('Jogo fechado', 'O controle voltou ao perfil anterior.')
    back = null
  }

  async function step() {
    const listed = names()
    state = listed.length ? nextGame(state, await processes(), listed) : { seen: [], pending: null }
    // o diário nunca pode impedir o perfil do jogo
    try {
      onSeen(state.seen)
    } catch (error) {
      console.error(error)
    }
    // fechados os jogos, voltam os ajustes do controle virtual
    if (!state.seen.length) onVirtual(null)
    if (!state.seen.length && back !== null) return giveBack()
    for (const name of warned) if (!state.seen.includes(name)) warned.delete(name)
    const exe = state.pending
    if (!exe) return
    if (exe !== last) wait = 0
    last = exe
    if (wait > 0) {
      wait--
      return
    }
    const result = await apply(exe, needsBackup)
    // sem resposta: a janela ainda está carregando
    if (!result) return
    if (!result.ok) {
      if (result.message && !warned.has(exe)) notify('Perfil por jogo', result.message)
      if (result.message) warned.add(exe)
      if (result.reason === 'sem-controle') wait = RETRY_TICKS
      // uma gravação que falhou não se repete sozinha: fechar e abrir o jogo tenta de novo
      if (result.reason === 'falha') state = { ...state, pending: null }
      return
    }
    warned.delete(exe)
    if (state.pending === exe) state = { ...state, pending: null }
    if (result.virtual) onVirtual(result.virtual)
    if (!result.written) return
    needsBackup = false
    // 2 = o próprio perfil dos jogos: não há para onde voltar
    if (result.previous !== 2) back ??= result.previous ?? null
    notify(`Perfil "${result.profile}" no controle`, result.game)
  }

  return {
    async tick() {
      if (busy) return
      busy = true
      try {
        await step()
      } catch {
        // falhou a lista de processos ou a janela fechou no meio: a próxima volta tenta de novo
      } finally {
        busy = false
      }
    },
  }
}
