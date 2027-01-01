import { useEffect, useRef, useState } from 'react'
import { IDLE, type LiveInput, type LivePart } from '../../domain/live-input'
import { PROTOCOL_NAME } from '../../input/recorder'
import { openDinput, type DinputState } from '../dinput'
import { BUTTON_IDS, newlyActive, readSnapshot, type InputId, type Snapshot } from '../../input/snapshot'
import { describeInput, NAMES } from './labels'
import { Pad } from './Pad'
import { BatteryCard } from './BatteryCard'
import { ReflexTest } from './ReflexTest'
import { StickTest } from './StickTest'
import { SubTabs } from './SubTabs'
import { useGamepad } from './useGamepad'

const SHOWN_APART: InputId[] = ['LT', 'RT', 'LStick', 'RStick']

// nomes dos extras no desenho
const EXTRAS: Partial<Record<InputId, string>> = { PR: 'P1', PL: 'P2', L4: 'P3', R4: 'P4' }

// nome da parte no desenho
const partOf = (id: InputId) => (EXTRAS[id] ?? PROTOCOL_NAME[id] ?? id) as LivePart
// só o modo DInput informa estes
const BACK: readonly InputId[] = ['L4', 'R4', 'PL', 'PR']

function toLive(s: Snapshot): LiveInput {
  const pressed = [...s.active].filter((id) => !SHOWN_APART.includes(id)).map(partOf)
  const axis = ({ x, y }: { x: number; y: number }) => [s.active.size ? x : 0, s.active.size ? y : 0] as const
  return s.active.size ? { pressed, lt: s.lt, rt: s.rt, left: axis(s.left), right: axis(s.right) } : IDLE
}

// o receptor manda centenas de relatórios por segundo: só o último de cada quadro vai para a tela
function useDinput() {
  const [state, setState] = useState<DinputState | null>(null)
  const [problem, setProblem] = useState('')
  const [opened, setOpened] = useState(false)
  const close = useRef<(() => Promise<void>) | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      void close.current?.()
    }
  }, [])

  // receptor tirado: volta para a leitura normal em vez de congelar no último estado
  function lost() {
    void close.current?.()
    close.current = null
    setState(null)
    setOpened(false)
  }

  async function open() {
    setProblem('')
    setOpened(true)
    let latest: DinputState | null = null
    let frame = 0
    try {
      close.current = await openDinput(navigator.hid, (next) => {
        latest = next
        frame ||= requestAnimationFrame(() => {
          frame = 0
          if (close.current) setState(latest)
        })
      }, lost)
      if (!close.current) setOpened(false)
      // saiu da aba com o seletor aberto
      else if (!mounted.current) void close.current()
    } catch (e) {
      setOpened(false)
      setProblem(`Não deu para abrir o receptor: ${(e as Error).message}`)
    }
  }

  return { state, problem, opened, open }
}

const PARTS = [['buttons', 'Botões'], ['sticks', 'Analógicos'], ['reflex', 'Reflexo e bateria']] as const

export function TestView({ dead = null }: { dead?: { left: number; right: number } | null }) {
  const gamepad = useGamepad()
  const [part, setPart] = useState<(typeof PARTS)[number][0]>('buttons')
  const dinput = useDinput()
  const snapshot = dinput.state?.snapshot ?? gamepad.snapshot
  const name = dinput.state ? 'Receptor em modo DInput' : gamepad.name
  const previous = useRef(readSnapshot(null))
  const nextKey = useRef(0)
  const [log, setLog] = useState<{ key: number; text: string }[]>([])

  const [presses, setPresses] = useState<Partial<Record<InputId, number>>>({})
  const checked: readonly InputId[] = dinput.state ? [...BUTTON_IDS, ...BACK] : BUTTON_IDS
  const missing = checked.filter((id) => !presses[id]).length
  const done = new Set<string>(Object.keys(presses).map((id) => partOf(id as InputId)))

  useEffect(() => {
    const pressed = newlyActive(previous.current, snapshot).filter((id) => id !== 'LStick' && id !== 'RStick')
    if (pressed.length) setPresses((old) => pressed.reduce((all, id) => ({ ...all, [id]: (all[id] ?? 0) + 1 }), old))
    const entries = newlyActive(previous.current, snapshot).map((id) => ({ key: nextKey.current++, text: describeInput(id, snapshot) }))
    previous.current = snapshot
    entries.reverse()
    if (entries.length) setLog((old) => [...entries, ...old].slice(0, 8))
  }, [snapshot])

  return (
    <section className="device" aria-labelledby="test-title">
      <h1 id="test-title">Teste ao vivo</h1>
      <p className="sub">{name ?? 'Aperte um botão no controle para começar.'}</p>
      {!snapshot.standard && (
        <p className="warn">O navegador não reconheceu o formato deste controle: os botões podem não acender. Use o receptor 2.4G ou o cabo.</p>
      )}
      <SubTabs label="Partes do teste" tabs={PARTS} value={part} onChange={setPart} />
      {/* escondidas em vez de desmontadas: a contagem dos botões e as medidas continuam */}
      <div hidden={part !== 'buttons'}>
      <div className="test-pad"><Pad input={toLive(snapshot)} done={done} /></div>
      <div className="card">
        <h3>Últimos acionados</h3>
        {log.length === 0 ? <p className="hint">Nada ainda.</p> : <ol className="log">{log.map((e) => <li key={e.key}>{e.text}</li>)}</ol>}
      </div>
      </div>
      <div hidden={part !== 'sticks'}>
      <div className="cards test-cards">
        <div className="card">
          <h3>Gatilhos e analógicos</h3>
          {(['LT', 'RT'] as const).map((id) => {
            const value = id === 'LT' ? snapshot.lt : snapshot.rt
            return <label key={id} className="meter">{id} <meter min={0} max={1} value={value} /> <span>{Math.round(value * 100)}%</span></label>
          })}
          <p className="hint">Esquerdo: X {snapshot.left.x.toFixed(2)} · Y {snapshot.left.y.toFixed(2)}</p>
          <p className="hint">Direito: X {snapshot.right.x.toFixed(2)} · Y {snapshot.right.y.toFixed(2)}</p>
        </div>
      </div>
      <StickTest snapshot={snapshot} ready={name !== null} dead={dead} />
      </div>
      <div hidden={part !== 'reflex'}>
      <ReflexTest snapshot={snapshot} ready={name !== null} />
      <BatteryCard />
      </div>
      <div hidden={part !== 'buttons'}>
      <div className="card check">
        <div className="check-head">
          <h3>Checagem dos botões</h3>
          <b>{missing ? `Faltam ${missing} de ${checked.length}` : 'Todos testados'}</b>
          <button type="button" onClick={() => setPresses({})}>Zerar</button>
        </div>
        <p className="hint">Aperte cada botão uma vez. Se um toque contar 2, ele está repicando.</p>
        <ul className="check-list" aria-label="Botões testados">
          {checked.map((id) => <li key={id} className={presses[id] ? 'done' : undefined}>{presses[id] ? `${NAMES[id]} ×${presses[id]}` : NAMES[id]}</li>)}
        </ul>
      </div>
      {dinput.state?.battery != null && <p className="link-pill">{`bateria ${dinput.state.battery}%`}</p>}
      <p className="hint">No modo XInput, o controle não informa L4, R4, PL, PR nem Star. Para testar L4, R4, PL e PR, use o receptor no modo DInput (o Star não aparece em nenhum modo).</p>
      {'hid' in navigator && !dinput.state && (
        <button type="button" disabled={dinput.opened} onClick={() => void dinput.open()}>{dinput.opened ? 'Aperte um botão no controle…' : 'Ler botões extras (modo DInput)'}</button>
      )}
      {dinput.problem && <p className="warn" role="alert">{dinput.problem}</p>}
      </div>
    </section>
  )
}
