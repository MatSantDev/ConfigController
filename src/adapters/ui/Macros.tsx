import { useEffect, useRef, useState } from 'react'
import type { ConfigSession } from '../../application/config-session'
import type { ConfigRecord } from '../../domain/config-record'
import { LOOP, MAX_STEPS, STEP_BUTTONS, TRIGGERS, XINPUT_MODE, isPresent, planMacro, triggerName, type MacroDraft, type Step } from '../../domain/macros'
import type { ProfileIndex } from '../../domain/values'
import { captureInto, moveStep, recordSteps, toSample, type Sample } from '../../input/recorder'
import { Segmented } from './Gyro'
import { functionName } from './names'
import { useGamepad } from './useGamepad'

const SHORT: Record<string, string> = { Select: '−', Start: '+', Up: '▲', Down: '▼', Left: '◀', Right: '▶' }

const DIRECTIONS: [string, [number, number]][] = [
  ['Parado', [127, 127]], ['↑', [127, 0]], ['↓', [127, 255]], ['←', [0, 127]], ['→', [255, 127]],
  ['↖', [0, 0]], ['↗', [255, 0]], ['↙', [0, 255]], ['↘', [255, 255]],
]

export interface MacroProps {
  session: ConfigSession
  record: ConfigRecord
  profile: ProfileIndex
  busy: boolean
  unsaved: boolean
  onSave: (draft: MacroDraft) => void
}

export function Macros({ session, record, profile, busy, unsaved, onSave }: MacroProps) {
  const [index, setIndex] = useState(0)
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState('P1')
  const [cycles, setCycles] = useState(1)
  const [loop, setLoop] = useState(false)
  const [interval, setIntervalMs] = useState(0)
  const [steps, setSteps] = useState<Step[]>([])
  const [problem, setProblem] = useState('')
  const [recording, setRecording] = useState(false)
  const samples = useRef<(Sample & { t: number })[]>([])
  // 'trigger' ou o número do passo esperando o próximo botão
  const [capture, setCapture] = useState<'trigger' | number | null>(null)
  const held = useRef<Sample | null>(null)
  const { snapshot } = useGamepad()
  const doc = record.toDoc()
  const slot = doc.slots[profile]
  const current = slot.macros.records[index]!
  const xinput = doc.gamepad_mode === XINPUT_MODE

  // carrega do controle a macro escolhida
  useEffect(() => {
    const present = slot.flag === 'enabled' && isPresent(current)
    setName(present ? current.name : '')
    setTrigger(present ? triggerName(current) : 'P1')
    setLoop(present && current.cycles_num === LOOP)
    setCycles(present && current.cycles_num !== LOOP ? current.cycles_num : 1)
    setIntervalMs(present ? current.interval_ms : 0)
    setSteps([])
    setProblem('')
    setRecording(false)
    if (!present || !xinput) return
    let stale = false
    session.readMacro(doc, profile, index).then(
      (read) => { if (!stale) setSteps(read) },
      (e: unknown) => { if (!stale) setProblem(`Não deu para ler a macro: ${(e as Error).message}`) },
    )
    return () => { stale = true }
  }, [index, profile, record])

  useEffect(() => {
    if (!recording) return
    const sample = { t: performance.now(), ...toSample(snapshot) }
    const last = samples.current[samples.current.length - 1]
    if (!last || JSON.stringify([last.buttons, last.ls, last.rs]) !== JSON.stringify([sample.buttons, sample.ls, sample.rs])) samples.current.push(sample)
  }, [recording, snapshot])

  useEffect(() => {
    if (capture === null) return
    const got = captureInto(held.current, snapshot)
    held.current = got.sample
    if (capture === 'trigger') {
      const hit = got.sample?.buttons.find((b) => TRIGGERS.includes(b))
      if (hit) {
        setTrigger(hit)
        setCapture(null)
      }
    } else if (got.done) {
      const sample = got.sample!
      setSteps((old) => old.map((s, j) => (j === capture ? { ...s, ...sample } : s)))
      setCapture(null)
    }
  }, [capture, snapshot])

  function startCapture(what: 'trigger' | number) {
    held.current = null
    setCapture(capture === what ? null : what)
  }

  function toggleRecording() {
    if (!recording) {
      samples.current = []
      setRecording(true)
      return
    }
    setRecording(false)
    // o último estado dura até agora
    const last = samples.current[samples.current.length - 1]
    if (last) setSteps(recordSteps([...samples.current, { ...last, t: performance.now() }]))
  }

  if (!xinput) return <p className="warn">Macros só podem ser gravadas com o controle em modo XInput (o modo normal no Windows).</p>
  if (slot.flag !== 'enabled') return <p className="warn">Este perfil está vazio. Crie-o em Perfil.</p>

  const setStep = (i: number, patch: Partial<Step>) => setSteps((old) => old.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  // confere antes: depois de uma falha a tela relê o controle e os passos editados se perderiam
  const save = (list: Step[]) => {
    const draft: MacroDraft = { slot: profile, index, name, trigger, cycles: loop ? 'loop' : cycles, intervalMs: interval, steps: list }
    try {
      planMacro(doc, draft)
    } catch (e) {
      return setProblem((e as Error).message)
    }
    setProblem('')
    onSave(draft)
  }

  return (
    <div className="cards">
      <div className="card wide">
        <Segmented name="macro" value={index} onChange={setIndex}
          options={slot.macros.records.map((m, i) => [i, isPresent(m) ? `${i + 1} · ${m.name || functionName(triggerName(m))}` : `${i + 1} · vazia`] as const)} />
        {unsaved && <p className="warn">Grave ou descarte as alterações pendentes antes de gravar uma macro.</p>}
        {problem && <p className="warn" role="alert">{problem}</p>}
      </div>
      <div className="card">
        <h3>Disparo</h3>
        <label>Nome</label>
        <input className="text" aria-label="Nome da macro" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
        <label>Botão que dispara</label>
        <select aria-label="Botão que dispara" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
          {TRIGGERS.map((t) => <option key={t} value={t}>{functionName(t)}</option>)}
        </select>
        <button type="button" onClick={() => startCapture('trigger')}>{capture === 'trigger' ? 'Esperando… aperte no controle' : 'Escolher apertando no controle'}</button>
        <p className="hint">L4, R4, PL e PR não são informados ao Windows: escolha na lista acima. Quem toca a macro é o próprio controle.</p>
        <label className="switch">
          <input type="checkbox" role="switch" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          <span>Repetir até apertar de novo</span>
        </label>
        {!loop && <><label>Repetições</label><input type="number" aria-label="Repetições" min={1} max={9999} value={cycles} onChange={(e) => setCycles(Number(e.target.value))} /></>}
        <label>Intervalo entre repetições (ms)</label>
        <input type="number" aria-label="Intervalo entre repetições" min={0} max={65535} value={interval} onChange={(e) => setIntervalMs(Number(e.target.value))} />
      </div>
      <div className="card">
        <h3>Gravar pelo controle</h3>
        <button type="button" className="primary" onClick={toggleRecording}>{recording ? 'Parar gravação' : 'Começar gravação'}</button>
        <p className="hint">{recording ? 'Gravando… faça a sequência no controle e clique em Parar com o mouse.' : 'Substitui os passos abaixo. Nada vai para o controle até você clicar em Gravar macro.'}</p>
      </div>
      <div className="card wide">
        <h3>{`Passos (${steps.length} de ${MAX_STEPS})`}</h3>
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={i}>
              <div className="step-row">
                <label>Duração (ms) <input type="number" min={0} max={65535} value={s.ms} onChange={(e) => setStep(i, { ms: Number(e.target.value) })} /></label>
                {(['ls', 'rs'] as const).map((stick) => {
                  const value = DIRECTIONS.findIndex(([, p]) => p[0] === s[stick][0] && p[1] === s[stick][1])
                  return (
                    <label key={stick}>
                      {stick === 'ls' ? 'Analógico esq.' : 'Analógico dir.'}
                      <select value={value} onChange={(e) => setStep(i, { [stick]: DIRECTIONS[Number(e.target.value)]![1] })}>
                        {value < 0 && <option value={-1}>Posição gravada</option>}
                        {DIRECTIONS.map(([text], n) => <option key={text} value={n}>{text}</option>)}
                      </select>
                    </label>
                  )
                })}
                <button type="button" onClick={() => startCapture(i)}>{capture === i ? 'Aperte e solte…' : 'Capturar'}</button>
                <button type="button" disabled={i === 0} onClick={() => setSteps((old) => moveStep(old, i, -1))}>Subir</button>
                <button type="button" disabled={i === steps.length - 1} onClick={() => setSteps((old) => moveStep(old, i, 1))}>Descer</button>
                <button type="button" disabled={steps.length >= MAX_STEPS} onClick={() => setSteps((old) => [...old.slice(0, i + 1), { ...s }, ...old.slice(i + 1)])}>Duplicar</button>
                <button type="button" onClick={() => setSteps((old) => old.filter((_, j) => j !== i))}>Remover</button>
              </div>
              <div className="chips">
                {STEP_BUTTONS.map((b) => (
                  <button type="button" key={b} aria-pressed={s.buttons.includes(b)}
                    onClick={() => setStep(i, { buttons: s.buttons.includes(b) ? s.buttons.filter((x) => x !== b) : [...s.buttons, b] })}>
                    {SHORT[b] ?? b}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" disabled={steps.length >= MAX_STEPS} onClick={() => setSteps((old) => [...old, { ms: 50, buttons: [], ls: [127, 127], rs: [127, 127] }])}>Adicionar passo</button>
          <button type="button" className="primary" disabled={busy || unsaved || recording || !steps.length} onClick={() => save(steps)}>Gravar macro</button>
          {isPresent(current) && <button type="button" disabled={busy || unsaved} onClick={() => save([])}>Apagar esta macro</button>}
        </div>
      </div>
    </div>
  )
}
