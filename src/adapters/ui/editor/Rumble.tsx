import { RumbleTest } from '../RumbleTest'
import { Features, SIDES, Slider, type Ctx } from './shared'

export function Rumble({ slot, edit, dirty }: Ctx) {
  return (
    <div className="cards">
      <RumbleTest />
      <div className="card">
        <h3>Motores</h3>
        {SIDES.map(([side, , name]) => (
          <Slider key={side} id={`rumble-${side}`} label={`Motor ${name} (%)`} max={100} value={Math.round((slot.rumble[side] ?? 1) * 100)}
            changed={dirty(`rumble/${side}`)} onChange={(v) => edit((s) => void (s.rumble[side] = Math.min(100, Math.max(0, v)) / 100))} />
        ))}
      </div>
      <div className="card">
        <h3>Vibração nos gatilhos</h3>
        <Features slot={slot} edit={edit} dirty={dirty} list={[['trigger_rumble', 'Ativar']]} />
        {SIDES.flatMap(([side, k]) => ([['start', 'início'], ['end', 'fim']] as const).map(([end, text]) => (
          <Slider key={side + end} id={`xr-${side}_${end}`} label={`${k}T ${text} (%)`} max={100} value={slot.xinput_rumble[`${side}_${end}`]}
            changed={dirty(`xinput_rumble/${side}_${end}`)} onChange={(v) => edit((s) => void (s.xinput_rumble[`${side}_${end}`] = Math.min(100, Math.max(1, v))))} />
        )))}
      </div>
    </div>
  )
}
