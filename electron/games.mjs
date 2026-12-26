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

export function createGameWatcher({ names, processes, apply, notify }) {
  let state = { seen: [], pending: null }
  let needsBackup = true
  let busy = false
  // jogos cuja falha já foi avisada: a tentativa se repete, o aviso não
  const warned = new Set()

  async function step() {
    const listed = names()
    if (!listed.length) {
      state = { seen: [], pending: null }
      return
    }
    state = nextGame(state, await processes(), listed)
    for (const name of warned) if (!state.seen.includes(name)) warned.delete(name)
    const exe = state.pending
    if (!exe) return
    const result = await apply(exe, needsBackup)
    // sem resposta: a janela ainda está carregando
    if (!result) return
    if (!result.ok) {
      if (!warned.has(exe)) notify('Perfil por jogo', result.message)
      warned.add(exe)
      return
    }
    warned.delete(exe)
    if (state.pending === exe) state = { ...state, pending: null }
    if (!result.written) return
    needsBackup = false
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
