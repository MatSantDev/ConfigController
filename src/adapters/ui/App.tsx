// Driving adapter: a tela só chama os casos de uso da ConfigSession e guarda edição no reducer.
import { useEffect, useReducer, useRef, useState } from 'react'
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
import type { Backup } from '../../application/backup'
import type { MacroDraft } from '../../domain/macros'
import { ICONS } from './icons'
import { LivePad } from './Pad'
import type { Callout, PanelKey } from './pad-geometry'
import { Review } from './Review'
import { initial, reducer } from './state'
import { NoChannelError, type Wiring } from './wiring'
import './styles.css'
import { useControllerMode } from './useControllerMode'

// espera parar de mexer antes de gravar sozinho
const AUTO_MS = 1000
const POLL_MS = 2500
const AUTO_KEY = 'salvar-auto'
// criar, apagar ou refazer um perfil inteiro sempre pede revisão
const needsReview = (changed: ReadonlySet<string>) =>
  [...changed].some((p) => p.endsWith('/flag')) || [...changed].filter((p) => !p.includes('/led_')).length > 8

const UDEV = 'KERNEL=="hidraw*", ATTRS{idVendor}=="2dc8", TAG+="uaccess"'
const PROFILES: ProfileIndex[] = [0, 1, 2]

type View = 'config' | 'test' | 'manual'
const VIEWS: [View, string][] = [['config', 'Configurar'], ['test', 'Teste ao vivo'], ['manual', 'Manual']]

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

function Landing({ wiring, busy, onConnect }: { wiring: Wiring; busy: boolean; onConnect: (demo: boolean) => void }) {
  const { supported } = wiring
  return (
    <section className="hero">
      <div className="hero-art" translate="no"><LivePad source={wiring} /></div>
      <div className="hero-copy">
        <p className="eyebrow"><span translate="no">WebHID</span> · nada para instalar</p>
        <h1><span translate="no">8BitDo Ultimate 2</span> do seu jeito</h1>
        <p className="lead">
          Botões, analógicos, gatilhos, vibração, luzes, giroscópio e macros, direto no Chrome ou Edge. As alterações
          ficam na tela até você revisar e confirmar.
        </p>
        {!supported && (
          <p role="alert" id="no-webhid" className="warn">
            {ICONS.alert}
            <span>Seu navegador não tem WebHID. Use Chrome ou Edge no computador para falar com o controle, ou abra o modo demo.</span>
          </p>
        )}
        <div className="cta">
          <button type="button" className="primary big" disabled={busy || !supported} aria-describedby={supported ? undefined : 'no-webhid'}
            onClick={() => onConnect(false)}>
            {ICONS.link}Conectar controle
          </button>
          <button type="button" className="big" disabled={busy} onClick={() => onConnect(true)}>{ICONS.flask}Abrir modo demo</button>
        </div>
        <details className="udev">
          <summary>Linux: o Chrome precisa da regra udev</summary>
          <p>Sem ela o Chrome não consegue abrir o hidraw do controle. É a mesma regra do 8bitdo-ultimate2-linux:</p>
          <pre translate="no"><code>{UDEV}</code></pre>
          <p>Salve em <code translate="no">/etc/udev/rules.d/70-8bitdo-u2.rules</code>, rode <code translate="no">sudo udevadm control --reload</code> e reconecte o controle.</p>
        </details>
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
  const busy = s.phase === 'busy'
  const snap = s.snap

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

  // foco depois do painel montar; perfil vazio não tem o campo
  useEffect(() => {
    if (jump) document.getElementById(jump.field)?.focus()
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

  const connect = (demo: boolean) => run('Conectando e lendo a configuração…', async () => {
    setReport('')
    const opened = demo ? wiring.openDemo() : await wiring.openReal()
    if (!opened) return dispatch({ type: 'failed', text: 'Nenhum controle escolhido. Clique em Conectar controle de novo e escolha o 8BitDo na lista.' })
    const read = await opened.session.connect()
    backedUp.current = false
    setSession(opened.session)
    dispatch({ type: 'loaded', snap: read, demo: opened.demo, text: 'Configuração lida do controle.' })
  })

  const reread = () => run('Relendo do controle…', async () => {
    const read = await (session as ConfigSession).readConfig()
    dispatch({ type: 'loaded', snap: read, demo: s.demo, text: 'Configuração relida, edições locais descartadas.' })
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
    if (backedUp.current || s.demo) return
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
        dispatch({ type: 'loaded', snap: { ...(snap as Snapshot), ...out }, demo: s.demo, text: done })
      } catch (e) {
        dispatch({ type: 'loaded', snap: await sess.readConfig(), demo: s.demo, text: '' })
        throw e
      }
    })

  const saveMacro = (draft: MacroDraft) => writeNow('Gravando a macro… não desligue.', draft.steps.length ? 'Macro gravada e conferida.' : 'Macro apagada.',
    async (sess, current) => ({ record: await sess.saveMacro(current.record, draft), theme: current.theme }))

  const restore = (backup: Backup) => writeNow('Restaurando… não desligue.', 'Backup restaurado e conferido.',
    (sess, current) => sess.restore(current.record, backup))

  const exportBackup = () => run('Lendo tudo do controle…', async () => {
    await downloadBackup(`backup-ultimate2-${new Date().toISOString().slice(0, 10)}.json`)
    dispatch({ type: 'loaded', snap: snap as Snapshot, demo: s.demo, text: 'Backup baixado.' })
  })

  const confirm = () => run('Gravando, salvando na flash e relendo para conferir…', async () => {
    const sess = session as ConfigSession
    await firstBackup()
    const out = await sess.applyChanges(sess.confirm(s.plan as Plan))
    dispatch({ type: 'written', ...out })
  })

  // gravação automática, só quando ligada; se falhar, desliga para não ficar tentando
  const autoPlan = autoSave && pending && 'plan' in pending && pending.count > 0 && !needsReview(changed) ? pending.plan : null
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

  const disconnect = () => run('Desconectando…', async () => {
    await (session as ConfigSession).disconnect()
    setSession(null)
    dispatch({ type: 'disconnected' })
  })

  function onJump(c: Callout) {
    setPanel(c.panel)
    setJump({ field: c.field })
  }

  const doc = s.doc as ConfigDoc
  const show = pending && ('problem' in pending || pending.count > 0)
  const unsaved = !!show
  // o diálogo de revisão não tem focus trap próprio: o resto da página sai do Tab e do leitor de tela
  const review = s.phase === 'review'
  const activeSlot = live?.slot ?? (snap ? doc.cur_slot : null)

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
          <span className="tag">Web</span>
          {mode && <span className="tag" role="status" aria-label="Modo do controle">{mode}</span>}
        </div>
        <nav className="views" aria-label="Seções">
          {VIEWS.map(([key, text]) => (
            <button key={key} type="button" aria-current={key === view ? 'page' : undefined} onClick={() => setView(key)}>{text}</button>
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

      {s.demo && (
        <p className="demo" inert={review}>{ICONS.flask}<span><strong>Modo demo:</strong> controle simulado, nada vai para o controle.</span></p>
      )}

      <main id="conteudo" inert={review}>
        {view === 'test' ? <TestView /> : view === 'manual' ? <ManualPage /> : !snap ? (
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
        ) : (
          <>
            {/* 3 é a edição lilás, a única cor conhecida */}
            <section className={`device${live?.edition === 3 ? ' lilac' : ''}`} aria-labelledby="device-title">
              <h1 id="device-title" translate="no">Ultimate 2</h1>
              <p className="sub">{`Perfil ativo no controle: ${activeProfile({ ...doc, cur_slot: activeSlot! })}`}</p>
              {activeSlot !== s.profile && (
                <p className="warn">{`O ${profileLabel(s.profile)} não é o perfil ativo no controle: o que você mudar só vale depois de ativá-lo no botão de perfil (o oval abaixo do Home).`}</p>
              )}
              <LivePad source={session as ConfigSession} demo={s.demo} onJump={onJump} leds={{ theme: s.theme, slot: doc.slots[s.profile] }} />
              <p className="hint">{s.demo ? 'Clique numa parte do desenho: ela acende como se fosse o controle.' : 'Aperte os botões do controle: eles acendem aqui.'}</p>
              <p className="link-pill">
                {s.demo ? ICONS.flask : ICONS.link}
                <span>{s.demo ? 'Controle simulado' : 'Conectado via WebHID'}</span>
              </p>
            </section>
            <fieldset className="bloqueio" disabled={busy}>
            <Editor state={s} dispatch={dispatch} panel={panel} onPanel={setPanel} changed={changed}
              macros={<Macros session={session as ConfigSession} record={snap.record} profile={s.profile} busy={busy} unsaved={unsaved} onSave={saveMacro} />}
              autoSave={autoSave} onAutoSave={changeAutoSave}
              backup={<BackupCard busy={busy} unsaved={unsaved} onExport={exportBackup} onRestore={restore} />} />
            </fieldset>
          </>
        )}
      </main>

      <footer className="statusbar" inert={review}>
        {show && (
          <section className="actionbar" aria-label="Alterações pendentes" data-problem={'problem' in pending || undefined}>
            <p aria-live="polite">
              {'problem' in pending ? pending.problem : `${pending.count} ${pending.count === 1 ? 'alteração' : 'alterações'}`}
              <small>{'problem' in pending ? 'Corrija o valor para poder gravar.' : 'Só na tela até você confirmar.'}</small>
            </p>
            <div className="actionbar-buttons">
              <button type="button" disabled={busy} onClick={() => dispatch({ type: 'discard' })}>Descartar</button>
              <button type="button" className="primary" disabled={busy || 'problem' in pending}
                onClick={() => dispatch({ type: 'review', plan: (pending as { plan: Plan }).plan })}>
                Revisar e gravar
              </button>
            </div>
          </section>
        )}
        <div className="statusrow">
          <p role="status" aria-live="polite" className={`status ${s.status?.tone ?? ''} ${busy ? 'busy' : ''}`}>{s.status?.text}</p>
          {snap && (
            <div className="session">
              <button type="button" disabled={busy} onClick={reread} title="Relê do controle e descarta as edições">{ICONS.reload}Reler</button>
              <button type="button" disabled={busy} onClick={disconnect}>{ICONS.power}Desconectar</button>
            </div>
          )}
          {live?.battery != null && <span className="fw">{`bateria ${live.battery}%`}</span>}
          {snap && <span className="fw">{`firmware ${firmware(snap)}`}</span>}
        </div>
      </footer>

      {s.phase === 'review' && (
        <Review plan={s.plan as Plan} doc={doc} theme={(snap as Snapshot).theme} onConfirm={confirm} onCancel={() => dispatch({ type: 'cancel' })} />
      )}
    </div>
  )
}
