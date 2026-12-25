import type { Slot } from '../../core/domain/types'
import { Card, Choice, Slider } from './widgets'

const KEYS: readonly (readonly [string, string])[] = [
  ['0x00004000', 'LT'], ['0x00008000', 'RT'], ['0x00000400', 'LB'], ['0x00000800', 'RB'], ['0x00000002', 'L3'], ['0x00000004', 'R3'],
]

export function GyroPage({ slot, edit }: { slot: Slot; edit: (fn: (s: Slot) => void) => void }) {
  const g = slot.sixaxis
  const type = g.flag === 'enabled' && (g.mapping_type === 1 || g.mapping_type === 2) ? g.mapping_type : 0

  // ao ligar, completa os campos que ainda não têm valor válido
  const setType = (v: number) =>
    edit((s) => {
      const six = s.sixaxis
      six.flag = v ? 'enabled' : 'disabled'
      if (!v) return
      six.mapping_type = v
      if (six.trigger_mode !== 1 && six.trigger_mode !== 2) six.trigger_mode = 1
      if (!(six.sensitivity >= 1 && six.sensitivity <= 10)) six.sensitivity = 10
      if (!(six.dead_compensate <= 100)) six.dead_compensate = 40
      if (!KEYS.some(([code]) => code === six.keys_map)) six.keys_map = '0x00008000'
    })

  return (
    <div className="grade">
      <Card title="Giroscópio">
        <Choice label="Usar o movimento como" value={type} onChange={setType}
          options={[[0, 'Desligado'], [1, 'Analógico direito'], [2, 'Analógico esquerdo']] as const} />
      </Card>
      {type !== 0 && (
        <>
          <Card title="Ativação">
            <Choice label="Como ativa" value={g.trigger_mode} onChange={(v) => edit((s) => void (s.sixaxis.trigger_mode = v))}
              options={[[1, 'Segurando o botão'], [2, 'Apertando liga/desliga']] as const} />
            <Choice label="Botão de ativação" value={g.keys_map} options={KEYS} onChange={(v) => edit((s) => void (s.sixaxis.keys_map = v))} />
          </Card>
          <Card title="Ajustes">
            <Slider label="Sensibilidade" min={1} max={10} value={g.sensitivity} onChange={(v) => edit((s) => void (s.sixaxis.sensitivity = v))} />
            <Slider label="Compensação de zona morta" max={100} show={(v) => `${v}%`} value={g.dead_compensate}
              onChange={(v) => edit((s) => void (s.sixaxis.dead_compensate = v))} />
          </Card>
        </>
      )}
    </div>
  )
}
