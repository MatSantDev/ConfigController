// Traduz o caminho e os valores de um campo alterado, pra lista de gravação.
import { GYRO_KEYS } from './Gyro'
import { functionName } from './names'

export const BUTTON: Record<string, string> = { Select: 'Menos (−)', Start: 'Mais (+)', Star: 'Star (★)', Up: 'direcional cima', Down: 'direcional baixo',
  Left: 'direcional esquerda', Right: 'direcional direita', P1: 'PR', P2: 'PL', P3: 'L4', P4: 'R4' }
export const FEATURE: Record<string, string> = {
  invert_LS_X: 'Inverter LS X', invert_LS_Y: 'Inverter LS Y', invert_RS_X: 'Inverter RS X', invert_RS_Y: 'Inverter RS Y',
  swap_sticks: 'Trocar analógicos', swap_triggers: 'Trocar gatilhos', swap_LS_dpad: 'Trocar LS com d-pad', trigger_rumble: 'Vibração nos gatilhos',
}
const FLAG: Record<string, string> = { enabled: 'Ligado', disabled: 'Desligado', off: 'Vazio' }
const SECTION: Record<string, string> = {
  rumble: 'Vibração', sticks: 'Analógicos', triggers: 'Gatilhos', xinput_rumble: 'Vibração nos gatilhos', special: 'Opções extras',
  mapping: 'Botões', macros: 'Macros', sixaxis: 'Giroscópio', led_dynamic: 'Luzes, dinâmico', led_hotwheel: 'Luzes, anel de fogo', led_single: 'Luzes, cor fixa',
}
const SIDE: Record<string, string> = { left: 'esquerdo', right: 'direito' }
const GYRO: Record<string, string> = { mapping_type: 'controla', trigger_mode: 'modo de ativação', keys_map: 'botão de ativação',
  sensitivity: 'sensibilidade', dead_compensate: 'compensação de zona morta' }

type Text = (v: string) => string
const same: Text = (v) => v
const pick = (table: Record<string, string>): Text => (v) => table[v] ?? v

function field(section: string, key: string, rest: string[]): [string, Text] | null {
  const [side, end] = key.split('_') as [string, string?]
  if (section === 'name') return ['Nome do perfil', same]
  if (section === 'flag') return ['Perfil', pick(FLAG)]
  if (!(section in SECTION)) return null
  if (key === 'flag') return [SECTION[section]!, pick(FLAG)]
  if (section === 'mapping') return [`Botão ${BUTTON[key] ?? key}`, functionName]
  if (section === 'special') return [SECTION.special!, (v) => (v ? v.split(',').map(pick(FEATURE)).join(', ') : 'nenhuma')]
  if (section === 'rumble') return [`Vibração, motor ${SIDE[key] ?? key}`, (v) => `${Math.round(Number(v) * 100)}%`]
  if (section === 'sticks') return [`Analógico ${SIDE[side]}, ${end === 'start' ? 'zona morta' : 'alcance'}`, same]
  if (section === 'triggers') return [`Gatilho ${SIDE[side]}, ${end === 'start' ? 'início' : 'fim'}`, same]
  if (section === 'xinput_rumble') return [`Vibração nos gatilhos, ${side === 'left' ? 'LT' : 'RT'} ${end === 'start' ? 'início' : 'fim'}`, (v) => `${v}%`]
  if (section === 'sixaxis') {
    const value: Text = key === 'mapping_type' ? pick({ 1: 'Analógico direito', 2: 'Analógico esquerdo' })
      : key === 'trigger_mode' ? pick({ 1: 'Segurando', 2: 'Liga/desliga' })
        : key === 'keys_map' ? (v) => GYRO_KEYS.find(([code]) => code === v)?.[1] ?? (Number(v) === 0 ? 'nenhum' : v)
          : same
    return [`Giroscópio, ${GYRO[key] ?? key}`, value]
  }
  if (section === 'led_single') return [`${SECTION.led_single}, LED ${Number(rest[0]) + 1}`, same]
  if (section.startsWith('led_')) return [`${SECTION[section]}, ${({ color: 'cor', bg_color: 'fundo', speed: 'velocidade' } as Record<string, string>)[key] ?? key}`, same]
  return null
}

export function describeChange(path: string, before: string, after: string): { what: string; before: string; after: string } {
  const [, slot, section, key = '', ...rest] = /^slots\//.test(path) ? path.split('/') : []
  const found = section ? field(section, key || section, rest) : null
  if (!found) return { what: path, before, after }
  const [name, value] = found
  return { what: `Perfil ${Number(slot) + 1} · ${name}`, before: value(before), after: value(after) }
}
