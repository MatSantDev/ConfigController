import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ConfigSession } from '../../application/config-session'
import type { ConfigRecord } from '../../domain/config-record'
import { MAX_STEPS, TRIGGERS, XINPUT_MODE, cyclesOf, isPresent, planMacro, triggerName, type MacroDraft, type Step } from '../../domain/macros'
import type { SavedMacro } from '../../domain/macro-library'
import type { ProfileIndex } from '../../domain/values'
import { captureInto, recordSteps, toSample, type Sample } from '../../input/recorder'
import { macroStore } from './library-store'
import { MacroLibrary, sameMacro, saveToLibrary } from './MacroLibrary'
import { MacroPreview } from './MacroPreview'
import { MacroSteps } from './MacroSteps'
import { functionName } from './names'
import { Timeline, type Head } from './Timeline'
import { useGamepad } from './useGamepad'

const playText = (cycles: MacroDraft['cycles']) => (cycles === 'loop' ? 'liga/desliga' : cycles === 1 ? 'toca 1 vez' : `toca ${cycles} vezes`)

export interface MacroProps {
  session: ConfigSession
  record: ConfigRecord
  profile: ProfileIndex
  busy: boolean
  unsaved: boolean
  // onWritten: o controle gravou e conferiu
  onSave: (draft: MacroDraft, onWritten?: () => void) => void
  // avisa quem está em volta que sair daqui perderia a edição
  onDirty: (dirty: boolean) => void
  // pergunta antes, se houver edição por perder
  guard: (go: () => void) => void
}

const VIEW_KEY = 'macro-vista'
const BLANK: SavedMacro = { name: '', trigger: 'P1', cycles: 1, intervalMs: 0, steps: [] }

export function Macros({ session, record, profile, busy, unsaved, onSave, onDirty, guard }: MacroProps) {
  const [index, setIndex] = useState(0)
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState('P1')
  const [cycles, setCycles] = useState(1)
  const [play, setPlay] = useState<'times' | 'loop'>('times')
  const [interval, setIntervalMs] = useState(0)
  const [steps, setSteps] = useState<Step[]>([])
  const [problem, setProblem] = useState('')
  const [recording, setRecording] = useState(false)
  const samples = useRef<(Sample & { t: number })[]>([])
  // 'trigger' ou o número do passo esperando o próximo botão
  const [capture, setCapture] = useState<'trigger' | number | null>(null)
  const held = useRef<Sample | null>(null)
  // passo com os controles à mostra; os outros ficam numa linha
  const [open, setOpen] = useState<number | null>(null)
  const [asList, setAsList] = useState(() => localStorage.getItem(VIEW_KEY) === 'lista')
  // por onde a prévia move o marcador da linha do tempo
  const head = useRef<((at: Head) => void) | null>(null)
  const list = macroStore.use()
  // a macro como veio do controle ou da biblioteca
  const [baseline, setBaseline] = useState<SavedMacro>(BLANK)
  const { snapshot } = useGamepad()
  const doc = record.toDoc()
  const slot = doc.slots[profile]
  const current = slot.macros.records[index]!
  const xinput = doc.gamepad_mode === XINPUT_MODE

  // perfil e lugar que estão na tela
  const shown = useRef('')
  // muda quando a tela recebe outra macro: uma leitura atrasada não pode cobrir os passos dela
  const reading = useRef(0)
  // o que acabou de ser gravado, até a tela receber o registro novo
  const written = useRef<SavedMacro | null>(null)

  const onScreen: SavedMacro = { name: name.trim(), trigger, cycles: play === 'loop' ? 'loop' : cycles, intervalMs: interval, steps }
  const saved = list.find((m) => m.name === onScreen.name)
  const kept = saved !== undefined && sameMacro(saved, onScreen)
  const edited = !kept && !sameMacro({ ...baseline, name: baseline.name.trim() }, onScreen)
  // layout: quem está em volta já sabe quando a tela pinta, senão um clique logo depois ainda vê o valor antigo
  useLayoutEffect(() => onDirty(edited || recording), [edited, recording])
  useLayoutEffect(() => () => onDirty(false), [])

  // nova chave = a linha do tempo e a prévia recomeçam para a macro que chegou
  const [turn, setTurn] = useState(0)

  function show(m: SavedMacro) {
    setTurn((n) => n + 1)
    reading.current++
    setBaseline(m)
    setName(m.name)
    setTrigger(m.trigger)
    setPlay(m.cycles === 'loop' ? 'loop' : 'times')
    setCycles(m.cycles === 'loop' ? 1 : m.cycles)
    setIntervalMs(m.intervalMs)
    setSteps(m.steps)
    setProblem('')
    setRecording(false)
    setCapture(null)
    setOpen(null)
  }

  // carrega do controle a macro escolhida
  useLayoutEffect(() => {
    const present = slot.flag === 'enabled' && isPresent(current)
    const head: SavedMacro = present
      ? { name: current.name, trigger: triggerName(current), cycles: cyclesOf(current.cycles_num), intervalMs: current.interval_ms, steps: [] }
      : BLANK
    // o controle foi relido com uma edição aberta (gravou, ou a gravação falhou): a tela fica, só muda a comparação
    const place = `${profile}/${index}`
    const sent = written.current
    written.current = null
    const keep = shown.current === place && (edited || sent !== null)
    shown.current = place
    if (keep) reading.current++
    else show(head)
    // gravado e conferido: já não está editada, sem esperar os passos voltarem do controle
    if (sent) setBaseline(sent)
    if (!present || !xinput) return keep ? setBaseline(head) : undefined
    const turn = reading.current
    session.readMacro(doc, profile, index).then(
      (read) => {
        if (turn !== reading.current) return
        setBaseline({ ...head, steps: read })
        if (!keep) setSteps(read)
      },
      (e: unknown) => { if (turn === reading.current) setProblem(`Não deu para ler a macro: ${(e as Error).message}`) },
    )
    return () => { reading.current++ }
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

  function changeView(next: boolean) {
    localStorage.setItem(VIEW_KEY, next ? 'lista' : 'linha')
    setAsList(next)
  }

  function startCapture(what: 'trigger' | number) {
    held.current = null
    setCapture(capture === what ? null : what)
  }

  function toggleRecording() {
    if (!recording) {
      samples.current = []
      setCapture(null)
      setOpen(null)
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

  // confere antes: depois de uma falha a tela relê o controle e os passos editados se perderiam
  const save = (list: Step[]) => {
    const draft: MacroDraft = { slot: profile, index, name, trigger, cycles: play === 'times' ? cycles : play, intervalMs: interval, steps: list }
    try {
      planMacro(doc, draft)
    } catch (e) {
      return setProblem((e as Error).message)
    }
    setProblem('')
    const sent = onScreen
    // apagar não passa por aqui: a tela recomeça do que ficou no controle
    onSave(draft, list.length ? () => { written.current = sent } : undefined)
  }

  const keep = () => setProblem(saveToLibrary(onScreen) ?? '')
  // apagar leva junto a edição aberta
  const erase = () => { setBaseline(onScreen); save([]) }

  const stepsProps = {
    steps, setSteps, open, capturing: typeof capture === 'number' ? capture : null, onCapture: startCapture,
    onOpen: (i: number | null) => { setOpen(i); setCapture(null) },
  }

  return (
    <div className="macros">
      <fieldset className="macro-slots">
        <legend>As 4 macros deste perfil</legend>
        {slot.macros.records.map((m, i) => {
          const present = isPresent(m)
          const title = present ? m.name || functionName(triggerName(m)) : 'vazia'
          return (
            <label key={i} data-empty={!present || undefined}>
              <input type="radio" name="macro" aria-label={`${i + 1} · ${title}`} checked={index === i} onChange={() => guard(() => setIndex(i))} />
              <span className="macro-slot">
                <b>{`${i + 1} · ${title}`}</b>
                <small>{present ? `${functionName(triggerName(m))} · ${playText(cyclesOf(m.cycles_num))}` : 'Criar macro'}</small>
              </span>
            </label>
          )
        })}
      </fieldset>

      <section className="card macro-editor" aria-label={`Macro ${index + 1}`}>
        <div className="macro-fields">
          <label>Nome<input className="text" aria-label="Nome da macro" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>
            Botão que dispara
            <select aria-label="Botão que dispara" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
              {TRIGGERS.map((t) => <option key={t} value={t}>{functionName(t)}</option>)}
            </select>
          </label>
          <label>
            Ao apertar
            <select aria-label="Ao apertar" value={play} onChange={(e) => setPlay(e.target.value as typeof play)}>
              <option value="times">Tocar N vezes</option>
              <option value="loop">Ligar e desligar (repete)</option>
            </select>
          </label>
          {play === 'times' && <label>Repetições<input type="number" aria-label="Repetições" min={1} max={9999} value={cycles} onChange={(e) => setCycles(Number(e.target.value))} /></label>}
          {(play === 'loop' || cycles > 1 || interval !== 0) && (
            <label>Intervalo entre repetições (ms)<input type="number" aria-label="Intervalo entre repetições" min={0} max={65535} value={interval} onChange={(e) => setIntervalMs(Number(e.target.value))} /></label>
          )}
        </div>
        <div className="row">
          <button type="button" className="small" onClick={() => startCapture('trigger')}>{capture === 'trigger' ? 'Esperando… aperte no controle' : 'Detectar botão'}</button>
          <span className="hint">L4, R4, PL e PR não são detectados: escolha na lista.</span>
        </div>

        <div className="steps-head">
          <h3>{`Passos (${steps.length} de ${MAX_STEPS})`}</h3>
          <div className="steps-tools">
            <button type="button" className="small" aria-pressed={!asList} onClick={() => changeView(false)}>Linha do tempo</button>
            <button type="button" className="small" aria-pressed={asList} onClick={() => changeView(true)}>Lista</button>
            <button type="button" className="small" aria-pressed={recording} onClick={toggleRecording}>{recording ? 'Parar gravação' : 'Gravar jogando'}</button>
          </div>
        </div>
        {recording && <p className="hint">Gravando… faça a sequência no controle e clique em Parar com o mouse. Ela substitui os passos abaixo.</p>}
        {!recording && !steps.length && <p className="hint">Adicione um passo ou use "Gravar jogando" para fazer a sequência no controle.</p>}
        {steps.length > 0 && <MacroPreview key={`previa-${turn}`} steps={steps} cycles={onScreen.cycles} intervalMs={interval} disabled={busy || recording} onHead={(at) => head.current?.(at)} />}
        {steps.length > 0 && (asList ? <MacroSteps {...stepsProps} /> : <Timeline key={`linha-${turn}`} {...stepsProps} disabled={busy || recording} headRef={head} />)}
        <button type="button" className="small add-step" disabled={recording || steps.length >= MAX_STEPS}
          onClick={() => { setSteps([...steps, { ms: 50, buttons: [], ls: [127, 127], rs: [127, 127] }]); setOpen(steps.length); setCapture(null) }}>Adicionar passo</button>

        {unsaved && <p className="warn">Grave ou descarte as alterações pendentes antes de gravar uma macro.</p>}
        {problem && <p className="warn" role="alert">{problem}</p>}
        <div className="macro-actions">
          <button type="button" className="primary" disabled={busy || unsaved || recording || !steps.length} onClick={() => save(steps)}>Gravar no controle</button>
          <button type="button" disabled={kept || recording || !onScreen.name || !steps.length} title={onScreen.name ? undefined : 'Dê um nome à macro para salvar'} onClick={keep}>
            {kept ? 'Salva na biblioteca' : saved ? 'Substituir na biblioteca' : 'Salvar na biblioteca'}
          </button>
          {isPresent(current) && <button type="button" className="macro-delete" aria-label="Apagar esta macro" disabled={busy || unsaved} onClick={erase}>Apagar</button>}
        </div>
        {steps.length > 0 && !onScreen.name && <p className="hint">Para salvar na biblioteca, dê um nome à macro.</p>}
      </section>

      <MacroLibrary place={index + 1} onUse={(m) => guard(() => show(m))} />
    </div>
  )
}
