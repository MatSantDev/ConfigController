// conexão com o controle: conecta sozinho, acompanha o estado dele e percebe quando some
import { useEffect, useRef, useState, type Dispatch } from 'react'
import type { ConfigSession, Status } from '../../../application/config-session'
import type { Action } from '../state'
import type { Opened, Wiring } from '../wiring'
import type { Run } from './useRun'

const POLL_MS = 2500
// quantas vezes tentar sozinho antes de esperar o clique
const AUTO_TRIES = 5

interface Params {
  wiring: Wiring
  busy: boolean
  dispatch: Dispatch<Action>
  run: Run
  clearReport: () => void
  // limpa o que só valia para a sessão que acabou
  onLeave: () => void
}

export function useConnection({ wiring, busy, dispatch, run, clearReport, onLeave }: Params) {
  const [session, setSession] = useState<ConfigSession | null>(null)
  const [live, setLive] = useState<Status | null>(null)
  // já baixou o backup desta conexão
  const backedUp = useRef(false)
  const present = useRef<Opened['present']>(undefined)
  const tries = useRef(0)

  // perfil ativo e bateria mudam sozinhos enquanto a página está aberta
  useEffect(() => {
    if (!session) return setLive(null)
    if (busy) return
    let stop = false
    const poll = () => session.status().then((st) => { if (!stop) setLive(st) }, () => {})
    void poll()
    const timer = setInterval(poll, POLL_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [session, busy])

  // o ícone da bandeja copia daqui enquanto a janela está aberta
  useEffect(() => void (window.lastBattery = live?.battery ?? null), [live])

  async function start(opened: Opened) {
    const read = await opened.session.connect()
    // conectou: depois de desconectar, só volta sozinho se o controle for desligado e ligado
    tries.current = AUTO_TRIES
    backedUp.current = false
    present.current = opened.present
    setSession(opened.session)
    dispatch({ type: 'loaded', snap: read, text: 'Configuração lida do controle.' })
  }

  const connect = () => run('Conectando e lendo a configuração…', async () => {
    clearReport()
    const opened = await wiring.openReal()
    if (!opened) return dispatch({ type: 'failed', text: 'Nenhum controle escolhido. Clique em Conectar controle de novo e escolha o 8BitDo na lista.' })
    await start(opened)
  })

  // ligou o controle, entra direto na configuração
  useEffect(() => {
    if (session || busy) return
    let stop = false
    const look = () => void wiring.openKnown().then((opened) => {
      if (stop) return
      if (!opened) tries.current = 0
      else if (tries.current < AUTO_TRIES) {
        tries.current++
        void run('Controle encontrado, lendo a configuração…', () => start(opened))
      }
    }, () => {})
    look()
    const timer = setInterval(look, POLL_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [wiring, session, busy])

  const reread = () => run('Relendo do controle…', async () => {
    const read = await (session as ConfigSession).readConfig()
    dispatch({ type: 'loaded', snap: read, text: 'Configuração relida, edições locais descartadas.' })
  })

  async function leave(text?: string) {
    // se o aparelho já sumiu, fechar o canal pode falhar: sai assim mesmo
    await (session as ConfigSession).disconnect().catch(() => {})
    setSession(null)
    onLeave()
    dispatch({ type: 'disconnected', text })
  }

  const disconnect = () => run('Desconectando…', () => leave())

  return { session, live, backedUp, present, tries, connect, reread, leave, disconnect }
}

// controle desligado ou tirado: volta para a tela inicial e fica esperando ele voltar
export function useGone({ session, present, tries, leave }: ReturnType<typeof useConnection>, busy: boolean, unsaved: boolean) {
  useEffect(() => {
    if (!session || busy) return
    let stop = false
    const timer = setInterval(() => void present.current?.().then((there) => {
      if (stop || there) return
      stop = true
      tries.current = 0
      void leave(unsaved ? 'Controle desligado. As alterações não gravadas foram descartadas.' : 'Controle desligado. Ligue de novo para continuar.')
    }, () => {}), POLL_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [session, busy, unsaved])
}
