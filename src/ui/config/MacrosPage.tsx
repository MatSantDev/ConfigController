import { useEffect, useRef, useState } from 'react'
import { LOOP, MAX_STEPS, STEP_BUTTONS, TRIGGERS, XINPUT_MODE, isPresent, triggerName, type Step } from '../../core/domain/macros'
import { recordSteps, toSample, type Sample } from '../../input/recorder'
import { useGamepad } from '../useGamepad'
import type { Controller } from '../useController'
import { functionName } from './names'
import { Card, Choice, Toggle } from './widgets'

const DIRECTIONS: [string, [number, number]][] = [
  ['Parado', [127, 127]], ['↑', [127, 0]], ['↓', [127, 255]], ['←', [0, 127]], ['→', [255, 127]],
  ['↖', [0, 0]], ['↗', [255, 0]], ['↙', [0, 255]], ['↘', [255, 255]],
]

const emptyStep = (): Step => ({ ms: 50, buttons: [], ls: [127, 127], rs: [127, 127] })

export function MacrosPage({ c }: { c: Controller }) {
  const [index, setIndex] = useState(0)
  const [name, setName] = useState('')
  const [trigger, setTrigger] = useState('P1')
  const [cycles, setCycles] = useState(1)
  const [loop, setLoop] = useState(false)
  const [interval, setIntervalMs] = useState(0)
  const [steps, setSteps] = useState<Step[]>([])
  const [recording, setRecording] = useState(false)
  const samples = useRef<(Sample & { t: number })[]>([])
  const { snapshot } = useGamepad()
  const doc = c.loaded!.record.toDoc()
  const slot = doc.slots[c.profile]
  const current = slot.macros.records[index]!

  // carrega a macro escolhida do controle
  useEffect(() => {
    const present = slot.flag === 'enabled' && isPresent(current)
    setName(present ? current.name : '')
    setTrigger(present ? triggerName(current) : 'P1')
    setLoop(present && current.cycles_num === LOOP)
    setCycles(present && current.cycles_num !== LOOP ? current.cycles_num : 1)
    setIntervalMs(present ? current.interval_ms : 0)
    setSteps([])
    setRecording(false)
    if (!present || doc.gamepad_mode !== XINPUT_MODE) return
    let stale = false
    c.readMacro(doc, c.profile, index).then(
      (read) => { if (!stale) setSteps(read) },
      (e: unknown) => { if (!stale) c.setStatus({ tone: 'error', text: `Não deu para ler a macro: ${String(e)}` }) },
    )
    return () => { stale = true }
  }, [index, c.profile, c.loaded])

  useEffect(() => {
    if (!recording) return
    const sample = { t: performance.now(), ...toSample(snapshot) }
    const last = samples.current[samples.current.length - 1]
    if (!last || JSON.stringify([last.buttons, last.ls, last.rs]) !== JSON.stringify([sample.buttons, sample.ls, sample.rs])) {
      samples.current.push(sample)
    }
  }, [recording, snapshot])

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

  if (doc.gamepad_mode !== XINPUT_MODE) {
    return <p className="aviso">Macros só podem ser gravadas com o controle em modo XInput (o modo normal no Windows).</p>
  }
  if (slot.flag !== 'enabled') return <p className="aviso">Este perfil está vazio. Crie-o na aba Perfis e backup.</p>

  const setStep = (i: number, patch: Partial<Step>) => setSteps((old) => old.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  const save = (list: Step[]) =>
    c.write('Gravando a macro… não desligue.', list.length ? 'Macro gravada e conferida.' : 'Macro apagada.', async (s, loaded) => ({
      record: await s.saveMacro(loaded.record, {
        slot: c.profile, index, name, trigger, cycles: loop ? 'loop' : cycles, intervalMs: interval, steps: list,
      }),
      theme: loaded.theme,
    }))

  return (
    <>
      <Choice label="Macro" value={index} onChange={setIndex}
        options={slot.macros.records.map((m, i) => [i, isPresent(m) ? `${i + 1}. ${m.name || functionName(triggerName(m))}` : `${i + 1}. vazia`] as const)} />
      {c.dirty && <p className="aviso">Salve ou descarte as alterações pendentes antes de gravar uma macro.</p>}
      <div className="grade">
        <Card title="Disparo">
          <label className="campo">Nome<input type="text" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="campo">
            Botão que dispara
            <select value={trigger} onChange={(e) => setTrigger(e.target.value)}>
              {TRIGGERS.map((t) => <option key={t} value={t}>{functionName(t)}</option>)}
            </select>
          </label>
          <Toggle label="Repetir até apertar de novo" checked={loop} onChange={setLoop} />
          {!loop && <label className="campo">Repetições<input type="number" min={1} max={9999} value={cycles} onChange={(e) => setCycles(Number(e.target.value))} /></label>}
          <label className="campo">Intervalo entre repetições (ms)<input type="number" min={0} max={65535} value={interval} onChange={(e) => setIntervalMs(Number(e.target.value))} /></label>
        </Card>
        <Card title="Gravar pelo controle">
          <button type="button" className="acao" onClick={toggleRecording}>{recording ? 'Parar gravação' : 'Começar gravação'}</button>
          <p className="nota">
            {recording ? 'Gravando… faça a sequência no controle e clique em Parar com o mouse.' : 'A gravação substitui os passos abaixo. Nada vai para o controle até você clicar em Gravar macro.'}
          </p>
        </Card>
      </div>
      <Card title={`Passos (${steps.length} de ${MAX_STEPS})`}>
        <ol className="passos">
          {steps.map((s, i) => (
            <li key={i}>
              <label>Duração <input type="number" min={0} max={65535} value={s.ms} onChange={(e) => setStep(i, { ms: Number(e.target.value) })} /> ms</label>
              <div className="opcoes">
                {STEP_BUTTONS.map((b) => (
                  <button type="button" key={b} aria-pressed={s.buttons.includes(b)}
                    onClick={() => setStep(i, { buttons: s.buttons.includes(b) ? s.buttons.filter((x) => x !== b) : [...s.buttons, b] })}>
                    {b === 'Select' ? '−' : b === 'Start' ? '+' : b}
                  </button>
                ))}
              </div>
              {(['ls', 'rs'] as const).map((stick) => {
                const value = DIRECTIONS.findIndex(([, p]) => p[0] === s[stick][0] && p[1] === s[stick][1])
                return (
                  <label key={stick}>
                    {stick === 'ls' ? 'Analógico esq.' : 'Analógico dir.'}{' '}
                    <select value={value} onChange={(e) => setStep(i, { [stick]: DIRECTIONS[Number(e.target.value)]![1] })}>
                      {value < 0 && <option value={-1}>Posição gravada</option>}
                      {DIRECTIONS.map(([text], n) => <option key={text} value={n}>{text}</option>)}
                    </select>
                  </label>
                )
              })}
              <button type="button" className="link" onClick={() => setSteps((old) => old.filter((_, j) => j !== i))}>Remover</button>
            </li>
          ))}
        </ol>
        <div className="linha">
          <button type="button" className="secundario" disabled={steps.length >= MAX_STEPS} onClick={() => setSteps((old) => [...old, emptyStep()])}>Adicionar passo</button>
          <button type="button" className="acao" disabled={c.busy || c.dirty || recording || !steps.length} onClick={() => save(steps)}>Gravar macro no controle</button>
          {isPresent(current) && <button type="button" className="secundario" disabled={c.busy || c.dirty} onClick={() => save([])}>Apagar esta macro</button>}
        </div>
      </Card>
    </>
  )
}
