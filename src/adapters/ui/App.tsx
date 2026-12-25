// Driving adapter: a tela só chama os casos de uso da ConfigSession e guarda edição no reducer.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { NoAnswerError } from '../../application/link'
import type { ConfigSession, Plan, Snapshot, Status } from '../../application/config-session'
import type { ConfigDoc } from '../../domain/types'
import { profileLabel } from '../../domain/values'
import type { ProfileIndex } from '../../domain/values'
import { BackupCard } from './Backup'
import { download } from './download'
import { Editor, activeProfile, firmware } from './Editor'
import { Macros } from './Macros'
import { ManualPage } from './ManualPage'
import { TestView } from './TestView'
import { TurboWatcher } from './TurboCard'
import type { InputId } from '../../input/snapshot'
import type { Backup } from '../../application/backup'
import type { MacroDraft } from '../../domain/macros'
import { ICONS } from './icons'
import { LivePad } from './Pad'
import type { Callout, PanelKey } from './pad-geometry'
import { Review } from './Review'
import { SavePage } from './SavePage'
import { initial, reducer } from './state'
import { NoChannelError, type Opened, type Wiring } from './wiring'
import './styles.css'
import { useControllerMode } from './useControllerMode'
import { Version } from './Version'

// espera parar de mexer antes de gravar sozinho
const AUTO_MS = 1000
const POLL_MS = 2500
// quantas vezes tentar sozinho antes de esperar o clique
const AUTO_TRIES = 5
const AUTO_KEY = 'salvar-auto'
const LAYOUT_KEY = 'layout'
// criar, apagar ou refazer um perfil inteiro sempre pede revisão
const needsReview = (changed: ReadonlySet<string>) =>
  [...changed].some((p) => p.endsWith('/flag')) || [...changed].filter((p) => !p.includes('/led_')).length > 8

const PROFILES: ProfileIndex[] = [0, 1, 2]

type View = 'config' | 'save' | 'test' | 'manual'
const VIEWS: [View, string][] = [['config', 'Configurar'], ['save', 'Gravar'], ['test', 'Teste ao vivo'], ['manual', 'Manual']]

function message(e: unknown): string {
  if (e instanceof NoAnswerError) {
    return 'O controle não respondeu. Mexa um analógico ou aperte um botão e tente de novo; se continuar, desconecte e reconecte o controle.'
  }
  return (e as Error).message
}

// mesmo --bg do styles.css, pra barra do navegador no celular acompanhar a página
const THEME_COLOR = { light: '#f5f4f8', dark: '#141416' }

// sem escolha a página segue o prefers-color-scheme; o botão fixa o oposto do q tá na tela
function flipTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  const next = dark ? 'light' : 'dark'
  root.dataset.theme = next
  // tema fixo: as duas metas (uma por media) passam a ter a mesma cor
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_COLOR[next]))
}

function Landing({ wiring, busy, onConnect }: { wiring: Wiring; busy: boolean; onConnect: () => void }) {
  const { supported } = wiring
  return (
    <section className="hero">
      <div className="hero-art" translate="no"><LivePad source={wiring} /></div>
      <div className="hero-copy">
        <h1><span translate="no">8BitDo Ultimate 2</span> do seu jeito</h1>
        <p className="lead">
          Botões, analógicos, gatilhos, vibração, luzes, giroscópio e macros. As alterações
          ficam na tela até você revisar e confirmar.
        </p>
        {!supported && (
          <p role="alert" id="no-webhid" className="warn">
            {ICONS.alert}
            <span>Seu navegador não tem WebHID. Use Chrome ou Edge no computador para falar com o controle.</span>
          </p>
        )}
        <div className="cta">
          <button type="button" className="primary big" disabled={busy || !supported} aria-describedby={supported ? undefined : 'no-webhid'}
            onClick={onConnect}>
            {ICONS.link}Conectar controle
          </button>
        </div>
        {supported && <p className="hint">Depois de autorizado uma vez, o app conecta sozinho quando você liga o controle.</p>}
      </div>
    </section>
  )
}

export function App({ wiring }: { wiring: Wiring }) {
  const mode = useControllerMode()
  const [s, dispatch] = useReducer(reducer, initial)
  const [session, setSession] = useState<ConfigSession | null>(null)
  const [panel, setPanel] = useState<PanelKey>('buttons')
  const [jump, setJump] = useState<{ field: string } | null>(null)
  const [view, setView] = useState<View>('config')
  const [report, setReport] = useState('')
  const backedUp = useRef(false)
  const [live, setLive] = useState<Status | null>(null)
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem(AUTO_KEY) === '1')
  const [turbo, setTurbo] = useState<ReadonlySet<InputId>>(new Set())
  const [turboPicks, setTurboPicks] = useState<ReadonlyMap<InputId, string>>(new Map())
  const present = useRef<Opened['present']>(undefined)
  const tries = useRef(0)
  const [split, setSplit] = useState(() => localStorage.getItem(LAYOUT_KEY) !== 'classico')
  const busy = s.phase === 'busy'
  const snap = s.snap

  function changeLayout() {
    localStorage.setItem(LAYOUT_KEY, split ? 'classico' : 'lado')
    setSplit(!split)
  }

  function changeAutoSave(on: boolean) {
    localStorage.setItem(AUTO_KEY, on ? '1' : '0')
    setAutoSave(on)
  }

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

  async function run(text: string, job: () => Promise<void>) {
    dispatch({ type: 'busy', text })
    try {
      await job()
    } catch (e) {
      if (e instanceof NoChannelError) setReport(e.report)
      dispatch({ type: 'failed', text: message(e) })
    }
  }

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
    setReport('')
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

  // o plano é puro (só compara registro), dá pra montar a cada render e contar o q tá staged
  function draft(): { plan: Plan; count: number } | { problem: string } | null {
    if (!snap || !session) return null
    try {
      const plan = session.planChanges(snap.record, s.doc as ConfigDoc, snap.theme, s.theme)
      return { plan, count: plan.changed.length + (plan.theme === null ? 0 : 1) }
    } catch (e) {
      return { problem: message(e) }
    }
  }
  const pending = draft()
  const changed = new Set(pending && 'plan' in pending ? pending.plan.changed : [])

  async function downloadBackup(name: string) {
    const current = snap as Snapshot
    download(name, JSON.stringify(await (session as ConfigSession).backup(current.record, current.theme), null, 2))
  }

  // antes da primeira gravação de cada conexão, baixa uma cópia do que está no controle
  async function firstBackup() {
    if (backedUp.current) return
    await downloadBackup('backup-ultimate2-antes-de-gravar.json')
    backedUp.current = true
  }

  // macros e restauração gravam direto; numa falha, relê para mostrar o que ficou no controle
  const writeNow = (text: string, done: string, job: (sess: ConfigSession, current: Snapshot) => Promise<{ record: Snapshot['record']; theme: number | null }>) =>
    run(text, async () => {
      const sess = session as ConfigSession
      await firstBackup()
      try {
        const out = await job(sess, snap as Snapshot)
        dispatch({ type: 'loaded', snap: { ...(snap as Snapshot), ...out }, text: done })
      } catch (e) {
        // se nem reler der certo, o erro que interessa ainda é o primeiro
        const read = await sess.readConfig().catch(() => null)
        if (read) dispatch({ type: 'loaded', snap: read, text: '' })
        throw e
      }
    })

  const saveMacro = (draft: MacroDraft) => writeNow('Gravando a macro… não desligue.', draft.steps.length ? 'Macro gravada e conferida.' : 'Macro apagada.',
    async (sess, current) => ({ record: await sess.saveMacro(current.record, draft), theme: current.theme }))

  const restore = (backup: Backup) => writeNow('Restaurando… não desligue.', 'Backup restaurado e conferido.',
    (sess, current) => sess.restore(current.record, backup))

  const exportBackup = () => run('Lendo tudo do controle…', async () => {
    await downloadBackup(`backup-ultimate2-${new Date().toLocaleDateString('sv-SE')}.json`)
    dispatch({ type: 'done', text: 'Backup baixado.' })
  })

  const confirm = () => run('Gravando, salvando na flash e relendo para conferir…', async () => {
    const sess = session as ConfigSession
    await firstBackup()
    const out = await sess.applyChanges(sess.confirm(s.plan as Plan))
    dispatch({ type: 'written', ...out })
  })

  // gravação automática, só quando ligada; se falhar, desliga para não ficar tentando
  const autoPlan = autoSave && !s.holdAuto && pending && 'plan' in pending && pending.count > 0 && !needsReview(changed) ? pending.plan : null
  useEffect(() => {
    if (!autoPlan || s.phase !== 'ready') return
    const timer = setTimeout(() => void run('Salvando automaticamente…', async () => {
      try {
        const sess = session as ConfigSession
        await firstBackup()
        dispatch({ type: 'written', ...(await sess.applyChanges(sess.confirm(autoPlan))) })
      } catch (e) {
        changeAutoSave(false)
        throw e
      }
    }), AUTO_MS)
    return () => clearTimeout(timer)
  }, [autoSave, s.doc, s.theme, s.phase])

  async function leave(text?: string) {
    // se o aparelho já sumiu, fechar o canal pode falhar: sai assim mesmo
    await (session as ConfigSession).disconnect().catch(() => {})
    setSession(null)
    setTurbo(new Set())
    setTurboPicks(new Map())
    setView('config')
    dispatch({ type: 'disconnected', text })
  }

  const disconnect = () => run('Desconectando…', () => leave())

  // marca apagada leva junto a escolha de qual botão era
  const changeTurbo = useCallback((next: ReadonlySet<InputId>) => {
    setTurbo(next)
    setTurboPicks((picks) => new Map([...picks].filter(([id]) => next.has(id))))
  }, [])

  function pickTurbo(id: InputId, button: string | null) {
    setTurboPicks((picks) => {
      const next = new Map(picks)
      if (button) next.set(id, button)
      else next.delete(id)
      return next
    })
  }

  function saveNow() {
    if (pending && 'plan' in pending) dispatch({ type: 'review', plan: pending.plan })
    else setView('save')
  }

  function onJump(c: Pick<Callout, 'panel' | 'field'>) {
    setPanel(c.panel)
    setJump({ field: c.field })
  }

  const doc = s.doc as ConfigDoc
  const show = pending && ('problem' in pending || pending.count > 0)
  const unsaved = !!show
  // o diálogo de revisão não tem focus trap próprio: o resto da página sai do Tab e do leitor de tela
  const review = s.phase === 'review'
  const activeSlot = live?.slot ?? (snap ? doc.cur_slot : null)

  // controle desligado ou tirado: volta para a tela inicial e fica esperando ele voltar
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

  // outro perfil ou outro mapeamento gravado: a saída percebida já não diz de qual botão veio
  const playing = snap && activeSlot !== null && activeSlot < 3 ? JSON.stringify(snap.record.toDoc().slots[activeSlot as ProfileIndex].mapping) : ''
  useEffect(() => changeTurbo(new Set()), [playing])

  // zona morta que o controle está usando agora
  const sticks = snap && activeSlot !== null && activeSlot < 3 ? snap.record.toDoc().slots[activeSlot as ProfileIndex].sticks : null
  const playingDead = sticks ? { left: sticks.left_start, right: sticks.right_start } : null

  // staged só existe na tela, recarregar ou fechar a aba perde tudo
  useEffect(() => {
    if (!unsaved) return
    const stop = (e: Event) => e.preventDefault()
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [unsaved])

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
          {VIEWS.filter(([key]) => key !== 'save' || snap).map(([key, text]) => (
            <button key={key} type="button" aria-current={key === view ? 'page' : undefined} onClick={() => setView(key)}>
              {key === 'save' && show && !autoPlan ? `${text} (${'problem' in pending! ? '!' : pending!.count})` : text}
            </button>
          ))}
        </nav>
        {snap && view === 'config' && (
          <div className="profiles" role="group" aria-label="Perfis">
            {PROFILES.map((i) => (
              <button key={i} type="button" aria-pressed={i === s.profile} onClick={() => dispatch({ type: 'profile', index: i })}>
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
        {view === 'test' ? <TestView dead={playingDead} /> : view === 'manual' ? <ManualPage /> : !snap ? (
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
            <Editor state={s} dispatch={dispatch} panel={panel} onPanel={setPanel} changed={changed}
              macros={<Macros session={session as ConfigSession} record={snap.record} profile={s.profile} busy={busy} unsaved={unsaved} onSave={saveMacro} />}
              autoSave={autoSave} onAutoSave={changeAutoSave} turbo={turbo} turboPicks={turboPicks} onTurboPick={pickTurbo} activeSlot={activeSlot!} onSave={saveNow}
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
              <button type="button" disabled={busy} onClick={reread} title="Relê do controle e descarta as edições">{ICONS.reload}Reler</button>
              <button type="button" disabled={busy} onClick={disconnect}>{ICONS.power}Desconectar</button>
            </div>
          )}
          {live?.battery != null && <span className="fw">{`bateria ${live.battery}%`}</span>}
          {snap && <span className="fw">{`firmware ${firmware(snap)}`}</span>}
          <Version />
        </div>
      </footer>

      {s.phase === 'review' && (
        <Review plan={s.plan as Plan} doc={doc} theme={(snap as Snapshot).theme} onConfirm={confirm} onCancel={() => dispatch({ type: 'cancel' })} />
      )}
    </div>
  )
}
