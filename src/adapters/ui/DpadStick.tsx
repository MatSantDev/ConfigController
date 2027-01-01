// Controle virtual: quem faz é o programa do Windows; aqui os botões, a situação e o desenho ao vivo.
import { useEffect, useState } from 'react'
import { AXIS_MAX, PRESETS, axis, type Virtual } from '../../domain/virtual'
import { SIDES, Slider, Switch } from './editor/shared'
import { KeyMapping } from './KeyMapping'
import { StickZone } from './StickZone'
import { SubTabs } from './SubTabs'
import { TurboMacros } from './TurboMacros'
import { useGamepad } from './useGamepad'
import { useVirtual } from './useVirtual'

const DRIVERS = {
  vigem: ['ViGEmBus', 'https://github.com/nefarius/ViGEmBus/releases/latest'],
  hidhide: ['HidHide', 'https://github.com/nefarius/HidHide/releases/latest'],
} as const

const PARTS = [['stick', 'Direcional e zona morta'], ['turbo', 'Turbo'], ['macros', 'Macros']] as const

const KEY_PARTS = [['keys', 'Teclas'], ['stick', 'Zona morta']] as const

const MODES = [['xbox', 'Xbox 360'], ['keys', 'Teclado e mouse']] as const

const AXES = [['y', 'andando para os lados, ignorar cima/baixo até'], ['x', 'andando para cima/baixo, ignorar os lados até']] as const

export function DpadStick() {
  const { desktop, state, setState } = useVirtual()
  const [part, setPart] = useState<(typeof PARTS)[number][0] | 'keys' | null>(null)
  if (!desktop || !state) return null
  const keys = state.settings.mode === 'keys'
  // a aba que não existe neste modo cai na primeira dele
  const shown = keys ? (part === 'stick' ? 'stick' : 'keys') : part === 'keys' || !part ? 'stick' : part
  const tune = (patch: Partial<Virtual>) => {
    // o controle da tela responde na hora; a resposta do app confirma
    setState({ ...state, settings: { ...state.settings, ...patch } })
    void desktop.tuneVirtual!(patch).then(setState, () => {})
  }
  return (
    <div className="virtual-view">
      <h1>Controle virtual</h1>
      <section className="card">
        <h3>Controle virtual</h3>
        <Switch label="Controle virtual" checked={state.on}
          onChange={(on) => void desktop.setDpadStick!(on).then(setState, () => {})} />
        <fieldset className="mode">
          <legend>O controle vira</legend>
          {MODES.map(([id, text]) => (
            <label key={id}>
              <input type="radio" name="virtual-mode" checked={(state.settings.mode ?? 'xbox') === id}
                onChange={() => tune(id === 'keys' && !state.settings.keys ? { mode: id, keys: PRESETS.desktop } : { mode: id })} />
              {text}
            </label>
          ))}
        </fieldset>
        <p className="hint">{keys ? 'O controle aperta teclas e move o mouse.' : 'O jogo recebe um controle virtual, com os ajustes abaixo.'} Funciona com o app aberto (pode ficar na bandeja).</p>
        {state.status === 'waiting' && <p className="hint">Esperando o controle no modo XInput.</p>}
        {state.status === 'active' && !state.paused && <p className="hint">{keys ? 'Ligado: o controle vale como teclado e mouse e o real fica escondido.' : 'Ligado: o jogo recebe o virtual e o real fica escondido.'}</p>}
        {state.paused && <p className="warn">Pausado. Segure Menos (−) + Mais (+) por 2 segundos para retomar.</p>}
        {state.reconnect && <p className="warn">Desligue e ligue o controle uma vez: agora o jogo vê o virtual como jogador 2. Se o jogo já estiver aberto, reabra.</p>}
        {state.status === 'error' && <p className="warn">{state.message}</p>}
        {state.status === 'missing' && (
          <p className="warn">
            Falta instalar:{' '}
            {state.missing.map((id, i) => (
              <span key={id}>{i > 0 && ' e '}<a href={DRIVERS[id][1]} target="_blank" rel="noreferrer">{DRIVERS[id][0]}</a></span>
            ))}
            . Depois de instalar, reinicie o PC e ligue de novo.
          </p>
        )}
      </section>
      {state.on && (
        <>
          <SubTabs label="Partes do controle virtual" tabs={keys ? KEY_PARTS : PARTS} value={shown} onChange={setPart} />
          {/* escondidas em vez de desmontadas: uma macro pela metade não se perde ao trocar de aba */}
          <section className="card" hidden={shown !== 'stick'}>
            <Tuning settings={state.settings} active={state.status === 'active'} fromGame={state.fromGame} tune={tune} />
          </section>
          {keys ? (
            <section className="card" hidden={shown !== 'keys'}>
              <KeyMapping map={state.settings.keys ?? PRESETS.desktop} tune={tune} />
            </section>
          ) : <TurboMacros settings={state.settings} tune={tune} part={shown as (typeof PARTS)[number][0]} />}
        </>
      )}
    </div>
  )
}

interface TuningProps { settings: Virtual; active: boolean; fromGame?: boolean; tune: (patch: Partial<Virtual>) => void }

function Tuning({ settings, active, fromGame, tune }: TuningProps) {
  const { snapshot } = useGamepad()
  const axes = useAxes(active)
  return (
    <>
      {fromGame && <p className="hint">Valendo os ajustes do perfil do jogo aberto. O que mudar aqui vale só até ele fechar.</p>}
      {settings.mode !== 'keys' && (
        <label className="switch">
          <input type="checkbox" checked={settings.dpad} onChange={(e) => tune({ dpad: e.target.checked })} />
          <span>Direcional como analógico esquerdo</span>
        </label>
      )}
      <div className="stick-pair">
      {SIDES.map(([side, letter, name]) => {
        const at = side === 'left' ? 0 : 2
        // com a ponte ligada o navegador pode estar lendo o virtual: a posição real vem dela
        const real = active && axes
          ? [axes[at]! / 32767, axes[at + 1]! / 32767] as const
          : [snapshot[side].x, -snapshot[side].y] as const
        const zone = { x: side === 'left' ? settings.lx : settings.rx, y: side === 'left' ? settings.ly : settings.ry }
        const game: [number, number] = [axis(real[0], zone.x), axis(real[1], zone.y)]
        const pressed = active && axes && side === 'left' && settings.dpad && settings.mode !== 'keys' ? axes[4]! : 0
        if (pressed & 12) game[0] = pressed & 4 ? -1 : 1
        if (pressed & 3) game[1] = pressed & 1 ? 1 : -1
        return (
          <div key={side}>
            <h4>{`Analógico ${name}`}</h4>
            <StickZone real={real} game={game} x={zone.x} y={zone.y} />
            {AXES.map(([a, text]) => {
              const key = `${letter.toLowerCase()}${a}` as 'lx' | 'ly' | 'rx' | 'ry'
              const label = `${name[0]!.toUpperCase()}${name.slice(1)}: ${text}`
              return <Slider key={key} id={`virtual-${key}`} label={label} max={AXIS_MAX} value={settings[key]} changed={false}
                onChange={(v) => tune({ [key]: Math.min(AXIS_MAX, Math.max(0, Math.round(v) || 0)) })} />
            })}
          </div>
        )
      })}
      </div>
    </>
  )
}

// onde o controle real está, informado pela ponte: lx, ly, rx, ry e botões
function useAxes(active: boolean) {
  const [axes, setAxes] = useState<number[] | null>(null)
  useEffect(() => {
    const read = window.desktop?.virtualAxes
    if (!active || !read) return setAxes(null)
    let stop = false
    const timer = setInterval(() => void read().then((next) => { if (!stop) setAxes(next) }, () => {}), 33)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [active])
  return axes
}
