// O que cada entrada do controle vira no modo teclado e mouse.
import { OUTPUTS, PRESETS, SPEED_MAX, STICK_USES, type KeyMap, type StickUse, type Virtual } from '../../domain/virtual'
import { Slider } from './editor/shared'
import { functionName } from './names'

// a ordem em que as entradas aparecem na tela
const INPUTS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Up', 'Down', 'Left', 'Right', 'Select', 'Start', 'L3', 'R3']

export const STICK_NAMES = [['left', 'Analógico esquerdo'], ['right', 'Analógico direito']] as const

export function KeyMapping({ map, tune }: { map: KeyMap; tune: (patch: Partial<Virtual>) => void }) {
  const change = (patch: Partial<KeyMap>) => tune({ keys: { ...map, ...patch } })
  const set = (input: string, output: string) => {
    const buttons = { ...map.buttons }
    if (output) buttons[input] = output
    else delete buttons[input]
    change({ buttons })
  }
  return (
    <>
      <div className="key-presets">
        <button type="button" onClick={() => tune({ keys: PRESETS.desktop })}>Modelo: área de trabalho</button>
        <button type="button" onClick={() => tune({ keys: PRESETS.game })}>Modelo: jogo</button>
      </div>
      <div className="key-grid">
        {STICK_NAMES.map(([side, name]) => (
          <label key={side}>
            <span>{name}</span>
            <select value={map[side]} onChange={(e) => change({ [side]: e.target.value as StickUse })}>
              {STICK_USES.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </label>
        ))}
      </div>
      <Slider id="key-speed" label="Velocidade do mouse e da rolagem" max={SPEED_MAX} value={map.speed} changed={false}
        onChange={(v) => change({ speed: Math.min(SPEED_MAX, Math.max(1, Math.round(v) || 1)) })} />
      <div className="key-grid">
        {INPUTS.map((input) => (
          <label key={input}>
            <span>{functionName(input)}</span>
            <select value={map.buttons[input] ?? ''} onChange={(e) => set(input, e.target.value)}>
              <option value="">nada</option>
              {OUTPUTS.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </label>
        ))}
      </div>
      <p className="hint">
        Segure Menos (−) + Mais (+) por 2 segundos para pausar e retomar. Funciona com o app aberto e o controle no modo XInput.
        Jogos online podem proibir e punir. Programas abertos como administrador não recebem os comandos.
        Os botões traseiros não aparecem separados.
      </p>
    </>
  )
}
