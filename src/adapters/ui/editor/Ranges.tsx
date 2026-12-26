import { LiveStick } from '../LiveStick'
import { useGamepad } from '../useGamepad'
import { Features, SIDES, Slider, type Ctx } from './shared'

type Sec = 'sticks' | 'triggers'
const RANGES: Record<Sec, { max: number; unit: string; start: string; end: string; both: [string, string][] }> = {
  sticks: { max: 128, unit: 'S', start: 'zona morta', end: 'alcance', both: [['swap_sticks', 'Trocar analógicos'], ['swap_LS_dpad', 'Trocar LS com d-pad']] },
  triggers: { max: 255, unit: 'T', start: 'início', end: 'fim', both: [['swap_triggers', 'Trocar gatilhos'], ['trigger_rumble', 'Vibração nos gatilhos']] },
}

// analógicos e gatilhos têm a mesma forma: início/fim por lado, mais as features dos dois
export function Ranges({ sec, ...ctx }: Ctx & { sec: Sec }) {
  const { slot, edit, dirty } = ctx
  const { max, unit, both } = RANGES[sec]
  const pct = (v: number) => (Math.min(v, max) / max) * 100
  // o que o controle está mandando agora, já com o que está gravado nele
  const { snapshot } = useGamepad()
  return (
    <div className="cards">
      {SIDES.map(([side, k, name]) => {
        const short = `${k}${unit}`
        const value = (end: 'start' | 'end') => slot[sec][`${side}_${end}`]
        const stick = snapshot[side]
        const amount = sec === 'sticks' ? Math.min(1, Math.hypot(stick.x, stick.y)) : snapshot[side === 'left' ? 'lt' : 'rt']
        const live = Math.round(amount * 100)
        return (
          <div key={side} className="card">
            <h3>{sec === 'sticks' ? `Analógico ${name}` : short}</h3>
            {sec === 'sticks' ? (
              <LiveStick x={stick.x} y={stick.y} reach={pct(value('end'))} dead={pct(value('start'))} />
            ) : (
              <div className="preview-trigger" aria-hidden="true">
                <span style={{ left: `${pct(value('start'))}%`, right: `${100 - pct(value('end'))}%` }} />
                <i className="live" style={{ width: `${live}%` }} />
              </div>
            )}
            {sec === 'triggers' && <p className="live-value">{`Agora: ${live}%`}</p>}
            {(['start', 'end'] as const).map((end) => (
              <Slider key={end} id={`${sec}-${side}_${end}`} label={`${short} ${RANGES[sec][end]}`} max={max} value={value(end)}
                changed={dirty(`${sec}/${side}_${end}`)} onChange={(v) => edit((s) => void (s[sec][`${side}_${end}`] = v))} />
            ))}
            {sec === 'sticks' && <Features {...ctx} list={[[`invert_${short}_X`, `Inverter ${short} X`], [`invert_${short}_Y`, `Inverter ${short} Y`]]} />}
          </div>
        )
      })}
      <div className="card wide">
        <h3>Os dois</h3>
        <Features {...ctx} list={both} />
        <UnknownFeatures {...ctx} />
        {sec === 'sticks' && <p className="hint">"Trocar LS com d-pad" inverte os dois: o d-pad vira o analógico esquerdo e o analógico vira o d-pad. Para o d-pad continuar d-pad e também mover o LS, crie macros com o direcional e o analógico no mesmo passo.</p>}
        <p className="hint">"Agora" mostra o que o controle está enviando, com a configuração já gravada nele. Aperte um botão se nada se mexer.</p>
      </div>
    </div>
  )
}

function UnknownFeatures({ slot }: Ctx) {
  const features = slot.special.features
  return Array.isArray(features) ? null : <p className="hint">Opções extras em formato desconhecido ({features}), ficam como estão.</p>
}
