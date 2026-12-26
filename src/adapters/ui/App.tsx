// Driving adapter: a tela só chama os casos de uso da ConfigSession e guarda edição no reducer.
import { useEffect, useReducer, useState } from 'react'
import type { ConfigSession, Plan, Snapshot } from '../../application/config-session'
import type { ConfigDoc } from '../../domain/types'
import { profileLabel } from '../../domain/values'
import type { ProfileIndex } from '../../domain/values'
import { LeaveMacro } from './LeaveMacro'
import { Landing } from './app/Landing'
import { flipTheme } from './app/theme'
import { useConnection, useGone } from './app/useConnection'
import { applyGame, failed, later, NO_CONTROLLER, restoreGame, type GameResult } from '../game'
import { useRun } from './app/useRun'
import { useSaving } from './app/useSaving'
import { useTurbo } from './app/useTurbo'
import { BackupCard } from './Backup'
import { Editor } from './Editor'
import { Games } from './Games'
import { activeProfile, firmware } from './editor/info'
import { ICONS } from './icons'
import { Macros } from './Macros'
import { ManualPage } from './ManualPage'
import { LivePad } from './Pad'
import { gameStore } from './library-store'
import type { Callout, PanelKey } from './pad-geometry'
import { Review } from './Review'
import { SavePage } from './SavePage'
import { initial, reducer } from './state'
import { TestView } from './TestView'
import { TurboWatcher } from './TurboCard'
import type { Wiring } from './wiring'
import './styles/index.css'
import { useControllerMode } from './useControllerMode'
import { Version } from './Version'

const LAYOUT_KEY = 'layout'

const PROFILES: ProfileIndex[] = [0, 1, 2]

type View = 'config' | 'save' | 'test' | 'games' | 'manual'
const VIEWS: [View, string][] = [['config', 'Configurar'], ['save', 'Gravar'], ['test', 'Teste ao vivo'], ['games', 'Jogos'], ['manual', 'Manual']]

export function App({ wiring }: { wiring: Wiring }) {
  const mode = useControllerMode()
  const [s, dispatch] = useReducer(reducer, initial)
  const [panel, setPanel] = useState<PanelKey>('buttons')
  const [jump, setJump] = useState<{ field: string } | null>(null)
  const [view, setView] = useState<View>('config')
  const [split, setSplit] = useState(() => localStorage.getItem(LAYOUT_KEY) !== 'classico')
  const busy = s.phase === 'busy'
  const snap = s.snap
  const { run, report, clearReport } = useRun(dispatch)
  const { turbo, turboPicks, changeTurbo, pickTurbo } = useTurbo()
  const connection = useConnection({
    wiring, busy, dispatch, run, clearReport,
    onLeave: () => {
      changeTurbo(new Set())
      setView('config')
    },
  })
  const { session, live, connect, reread, disconnect } = connection
  const { autoSave, changeAutoSave, autoPlan, pending, changed, saveMacro, restore, exportBackup, confirm, readMacros } =
    useSaving({ session, s, dispatch, run, backedUp: connection.backedUp })

  // macro editada e ainda não gravada: só existe na aba Macros aberta
  const [macroEdited, setMacroEdited] = useState(false)
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null)
  // nova chave = a aba Macros recomeça do que está no controle
  const [macroTurn, setMacroTurn] = useState(0)
  const guard = (go: () => void) => (macroEdited ? setLeaving({ go }) : go())

  function changeLayout() {
    localStorage.setItem(LAYOUT_KEY, split ? 'classico' : 'lado')
    setSplit(!split)
  }

  // foco depois do painel montar; perfil vazio não tem o campo
  useEffect(() => {
    const field = jump && document.getElementById(jump.field)
    if (!field) return
    field.focus()
    // destaca a linha do ajuste por um instante: o foco sozinho quase não aparece depois de um clique
    const row = field.closest('.remap, .slider') ?? field
    row.setAttribute('data-jumped', '')
    const timer = setTimeout(() => row.removeAttribute('data-jumped'), 1500)
    return () => {
      clearTimeout(timer)
      row.removeAttribute('data-jumped')
    }
  }, [jump])

  function saveNow() {
    if (pending && 'plan' in pending) dispatch({ type: 'review', plan: pending.plan })
    else guard(() => setView('save'))
  }

  function onJump(c: Pick<Callout, 'panel' | 'field'>) {
    guard(() => {
      setPanel(c.panel)
      setJump({ field: c.field })
    })
  }

  const doc = s.doc as ConfigDoc
  const show = pending && ('problem' in pending || pending.count > 0)
  const unsaved = !!show
  // o diálogo de revisão não tem focus trap próprio: o resto da página sai do Tab e do leitor de tela
  const review = s.phase === 'review' || leaving !== null
  const activeSlot = live?.slot ?? (snap ? doc.cur_slot : null)

  useGone(connection, busy, unsaved || macroEdited)

  // outro perfil ou outro mapeamento gravado: a saída percebida já não diz de qual botão veio
  const playing = snap && activeSlot !== null && activeSlot < 3 ? JSON.stringify(snap.record.toDoc().slots[activeSlot as ProfileIndex].mapping) : ''
  useEffect(() => changeTurbo(new Set()), [playing])

  // zona morta que o controle está usando agora
  const sticks = snap && activeSlot !== null && activeSlot < 3 ? snap.record.toDoc().slots[activeSlot as ProfileIndex].sticks : null
  const playingDead = sticks ? { left: sticks.left_start, right: sticks.right_start } : null

  // staged só existe na tela, recarregar ou fechar a aba perde tudo
  useEffect(() => {
    if (!unsaved && !macroEdited) return
    const stop = (e: Event) => e.preventDefault()
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [unsaved, macroEdited])

  // a bandeja precisa saber quais .exe vigiar
  const games = gameStore.use()
  useEffect(() => window.desktop?.setGames(games.map((g) => g.name)), [games])

  // com a janela aberta quem fala com o controle é ela: o processo principal pede a gravação por aqui
  async function applyFromTray(exe: string): Promise<GameResult> {
    if (s.phase === 'busy') return later('')
    if (!session) return NO_CONTROLLER
    if (unsaved || macroEdited || s.phase !== 'ready') return later('Há alterações não gravadas na tela: o perfil do jogo não foi aplicado.')
    let result: GameResult = failed('Não deu para aplicar o perfil do jogo.')
    await run('Aplicando o perfil do jogo…', async () => {
      const { snap: read, ...out } = await applyGame(session, exe, !connection.backedUp.current)
      result = out as GameResult
      if (out.ok && out.written && read) {
        connection.backedUp.current = true
        setMacroTurn((n) => n + 1)
        dispatch({ type: 'loaded', snap: read, text: `Perfil "${out.profile}" no controle.` })
      } else if (out.ok) dispatch({ type: 'done', text: `Perfil "${out.profile}" já estava no controle.` })
      else {
        // a gravação pode ter parado no meio: mostra o que ficou
        dispatch({ type: 'loaded', snap: await session.readConfig(), text: '' })
        dispatch({ type: 'failed', text: out.message })
      }
    })
    return result
  }
  useEffect(() => {
    window.applyGame = applyFromTray
    // só o perfil ativo muda: não mexe nas edições, então não precisa ocupar a tela
    window.restoreProfile = async (slot) => (s.phase === 'busy' ? later('') : session ? restoreGame(session, slot) : NO_CONTROLLER)
    return () => {
      delete window.applyGame
      delete window.restoreProfile
    }
  })

  return (
    <div className="app">
      <a className="skip" href="#conteudo" inert={review}>Pular para o conteúdo</a>
      <header className="topbar" inert={review}>
        <div className="brand">
          <span className="logo" aria-hidden="true">{ICONS.buttons}</span>
          <span translate="no">8BitDo Ultimate 2</span>
          {mode && <span className="tag" role="status" aria-label="Modo do controle">{mode}</span>}
        </div>
        <nav className="views" aria-label="Seções">
          {VIEWS.filter(([key]) => (key !== 'save' || snap) && (key !== 'games' || window.desktop)).map(([key, text]) => (
            <button key={key} type="button" aria-current={key === view ? 'page' : undefined} onClick={() => (key === view ? undefined : guard(() => setView(key)))}>
              {key === 'save' && show && !autoPlan ? `${text} (${'problem' in pending! ? '!' : pending!.count})` : text}
            </button>
          ))}
        </nav>
        {snap && view === 'config' && (
          <div className="profiles" role="group" aria-label="Perfis">
            {PROFILES.map((i) => (
              <button key={i} type="button" aria-pressed={i === s.profile} onClick={() => (i === s.profile ? undefined : guard(() => dispatch({ type: 'profile', index: i })))}>
                {profileLabel(i)}
                {i === activeSlot && <span className="dot" aria-hidden="true" title="Ativo no controle" />}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="icon-btn theme-toggle" aria-label="Mudar tema" title="Mudar tema claro/escuro" onClick={flipTheme}>
          {ICONS.theme}
        </button>
      </header>

      {snap && <TurboWatcher found={turbo} onChange={changeTurbo} />}

      <main id="conteudo" className={split && snap && view === 'config' ? 'workbench' : undefined} inert={review}>
        {view === 'test' ? <TestView dead={playingDead} /> : view === 'games' ? <Games /> : view === 'manual' ? <ManualPage /> : !snap ? (
          <>
            <Landing wiring={wiring} busy={busy} onConnect={connect} />
            {report && (
              <div className="card report">
                <h3>Relatório do dispositivo</h3>
                <pre>{report}</pre>
                <button type="button" onClick={() => void navigator.clipboard.writeText(report)}>Copiar relatório</button>
              </div>
            )}
          </>
        ) : view === 'save' ? (
          <SavePage pending={pending} doc={doc} theme={snap.theme} busy={busy} autoSave={autoSave} onAutoSave={changeAutoSave}
            onReview={(plan) => dispatch({ type: 'review', plan })} onDiscard={() => dispatch({ type: 'discard' })} />
        ) : (
          <>
            {/* 3 é a edição lilás, a única cor conhecida */}
            <section className={`device${live?.edition === 3 ? ' lilac' : ''}`} aria-labelledby="device-title">
              <h1 id="device-title" translate="no">Ultimate 2</h1>
              <p className="sub">{`Perfil ativo no controle: ${activeProfile({ ...doc, cur_slot: activeSlot! })}`}</p>
              {activeSlot !== s.profile && (
                <p className="warn">{`O ${profileLabel(s.profile)} não é o perfil ativo no controle: o que você mudar só vale depois de ativá-lo no botão de perfil (o oval abaixo do Home).`}</p>
              )}
              <LivePad source={session as ConfigSession} onJump={onJump} leds={{ theme: s.theme, slot: doc.slots[s.profile] }} />
              <p className="hint">Aperte os botões do controle: eles acendem aqui.</p>
              <p className="link-pill">
                {ICONS.link}
                <span>Controle conectado</span>
              </p>
            </section>
            <fieldset className="bloqueio" disabled={busy}>
            {unsaved && !autoPlan && (
              <div className="card pendbar">
                <span>Há alterações só na tela, ainda não gravadas no controle.</span>
                <button type="button" className="primary" onClick={saveNow}>Revisar e gravar</button>
              </div>
            )}
            <Editor state={s} dispatch={dispatch} panel={panel} onPanel={(p) => (p === panel ? undefined : guard(() => setPanel(p)))} changed={changed}
              macros={<Macros key={macroTurn} session={session as ConfigSession} record={snap.record} profile={s.profile} busy={busy} unsaved={unsaved} onSave={saveMacro} onDirty={setMacroEdited} guard={guard} />}
              autoSave={autoSave} onAutoSave={changeAutoSave} turbo={turbo} turboPicks={turboPicks} onTurboPick={pickTurbo} activeSlot={activeSlot!} onSave={saveNow} unsaved={unsaved} onSaveMacro={saveMacro} readMacros={readMacros}
              backup={<BackupCard busy={busy} unsaved={unsaved} onExport={exportBackup} onRestore={restore} />} />
            </fieldset>
          </>
        )}
      </main>

      {autoPlan && <div className="saving" role="status" aria-label="Salvando" />}

      <footer className="statusbar" inert={review}>
        <div className="statusrow">
          <p role="status" aria-live="polite" className={`status ${s.status?.tone ?? ''} ${busy ? 'busy' : ''}`}>{s.status?.text}</p>
          {snap && (
            <div className="session">
              {view === 'config' && (
                <button type="button" className="layout-switch" onClick={changeLayout}>{split ? 'Layout clássico' : 'Layout lado a lado'}</button>
              )}
              <button type="button" disabled={busy} onClick={() => guard(() => { setMacroTurn((n) => n + 1); void reread() })} title="Relê do controle e descarta as edições">{ICONS.reload}Reler</button>
              <button type="button" disabled={busy} onClick={() => guard(() => void disconnect())}>{ICONS.power}Desconectar</button>
            </div>
          )}
          {live?.battery != null && <span className="fw">{`bateria ${live.battery}%`}</span>}
          {snap && <span className="fw">{`firmware ${firmware(snap)}`}</span>}
          <Version />
        </div>
      </footer>

      {leaving && <LeaveMacro onStay={() => setLeaving(null)} onLeave={() => { setLeaving(null); leaving.go() }} />}

      {s.phase === 'review' && (
        <Review plan={s.plan as Plan} doc={doc} theme={(snap as Snapshot).theme} onConfirm={confirm} onCancel={() => dispatch({ type: 'cancel' })} />
      )}
    </div>
  )
}
