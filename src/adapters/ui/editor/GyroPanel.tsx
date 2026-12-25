import { GYRO_KEYS, Segmented, gyroType, setGyroType } from '../Gyro'
import { LiveStick } from '../LiveStick'
import { useGamepad } from '../useGamepad'
import { Slider, type Ctx } from './shared'

export function Gyro({ slot, edit, dirtyGyro, onSave }: Ctx & { dirtyGyro: boolean; onSave: () => void }) {
  const { snapshot } = useGamepad()
  const g = slot.sixaxis
  const type = gyroType(g)
  return (
    <div className="cards">
      <div className="card wide">
        <h3>Usar o movimento como</h3>
        <Segmented name="gyro-type" value={type} onChange={(v) => edit((s) => setGyroType(s, v))}
          options={[[0, 'Desligado'], [1, 'Analógico direito'], [2, 'Analógico esquerdo']] as const} />
        <p className="hint">Inclinar o controle passa a mexer um analógico, bom para mirar em jogos. Escolha o analógico e o botão que ativa, grave no controle e incline segurando o botão.</p>
      </div>
      {type !== 0 && (
        <>
          <div className="card">
            <h3>Testar o giroscópio</h3>
            <LiveStick x={snapshot[type === 1 ? 'right' : 'left'].x} y={snapshot[type === 1 ? 'right' : 'left'].y} />
            {dirtyGyro && (
              <div className="warn">
                <span>Grave antes de testar: o controle ainda usa a configuração anterior.</span>
                <button type="button" className="primary" onClick={onSave}>Gravar agora</button>
              </div>
            )}
            <p className="hint">{`Segure o botão de ativação (no modo liga/desliga, aperte uma vez) e incline o controle: o ponto do analógico ${type === 1 ? 'direito' : 'esquerdo'} deve se mover.`}</p>
          </div>
          <div className="card">
            <h3>Ativação</h3>
            <Segmented name="gyro-mode" value={g.trigger_mode} onChange={(v) => edit((s) => void (s.sixaxis.trigger_mode = v))}
              options={[[1, 'Segurando'], [2, 'Liga/desliga']] as const} />
            <h3>Botão</h3>
            <Segmented name="gyro-key" value={g.keys_map} options={GYRO_KEYS} onChange={(v) => edit((s) => void (s.sixaxis.keys_map = v))} />
          </div>
          <div className="card">
            <h3>Ajustes</h3>
            <Slider id="gyro-sens" label="Sensibilidade" max={10} value={g.sensitivity} changed={false}
              onChange={(v) => edit((s) => void (s.sixaxis.sensitivity = Math.min(10, Math.max(1, v))))} />
            <Slider id="gyro-dead" label="Compensação de zona morta (%)" max={100} value={g.dead_compensate} changed={false}
              onChange={(v) => edit((s) => void (s.sixaxis.dead_compensate = Math.min(100, Math.max(0, v))))} />
          </div>
        </>
      )}
    </div>
  )
}
