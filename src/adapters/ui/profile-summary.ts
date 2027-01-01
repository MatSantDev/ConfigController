// O que um perfil salvo tem, em linhas curtas por assunto, para ver antes de aplicar.
import { ConfigRecord } from '../../domain/config-record'
import type { SavedProfile } from '../../domain/library'
import { CFG_SIZE } from '../../domain/packet'
import { defaultSlot } from '../../domain/record'
import { OUTPUTS, STICK_USES, type Virtual } from '../../domain/virtual'
import { BUTTON, FEATURE } from './change-text'
import { STICK_NAMES } from './KeyMapping'
import { functionName } from './names'
import { MODES, triggerText } from './TurboMacros'

const label = (list: ReadonlyArray<readonly [string, string]>, id: string) => list.find(([key]) => key === id)?.[1] ?? id

function virtualLines(virtual: Virtual): string[] {
  const zones = [
    `Zona morta esquerdo: horizontal ${virtual.lx}%, vertical ${virtual.ly}%`,
    `Zona morta direito: horizontal ${virtual.rx}%, vertical ${virtual.ry}%`,
  ]
  if (virtual.mode === 'keys' && virtual.keys) {
    const { keys } = virtual
    return ['Controle vira teclado e mouse',
      ...STICK_NAMES.map(([side, name]) => `${name}: ${label(STICK_USES, keys[side])}`),
      ...Object.entries(keys.buttons).map(([input, output]) => `${functionName(input)}: ${label(OUTPUTS, output!)}`),
      ...zones]
  }
  return [`Direcional como analógico: ${virtual.dpad ? 'sim' : 'não'}`, ...zones,
    ...(virtual.turbo ?? []).map((t) => `Turbo no ${functionName(t.button)}: ${t.hz} por segundo`),
    ...(virtual.macros ?? []).map((m) => `Macro ${m.name}: ${triggerText(m.trigger)}, ${MODES[m.mode]}`)]
}

export function summarize({ slot, mode, macros, virtual }: SavedProfile): [string, string[]][] {
  const blank = ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE)).toDoc()
  const factory = defaultSlot({ ...blank, gamepad_mode: mode }, 0, 'x').slots[0]
  const off = 'Padrão do controle'
  const set = (section: { flag: string }, lines: () => string[]) => (section.flag === 'enabled' ? lines() : [off])
  const button = (key: string) => BUTTON[key] ?? key
  const sides = (name: (side: string) => string) => ([['left', 'Esquerdo'], ['right', 'Direito']] as const).map(([side, label]) => name(`${side}|${label}`))
  const range = (r: typeof slot.sticks, start: string, end: string) => sides((s) => {
    const [side, label] = s.split('|') as ['left' | 'right', string]
    return `${label}: ${start} ${r[`${side}_start`]}, ${end} ${r[`${side}_end`]}`
  })

  const changed = slot.mapping.flag === 'enabled'
    ? Object.entries(slot.mapping).filter(([key, v]) => key !== 'flag' && v !== factory.mapping[key]).map(([key, v]) => `${button(key)} → ${functionName(v)}`)
    : []
  const features = slot.special.flag === 'enabled' && Array.isArray(slot.special.features) ? slot.special.features.map((f) => FEATURE[f] ?? f) : []
  const percent = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)

  return [
    ['Botões', changed.length ? changed : ['Nenhum botão trocado']],
    ['Analógicos', [...set(slot.sticks, () => range(slot.sticks, 'zona morta', 'alcance')), ...features]],
    ['Gatilhos', set(slot.triggers, () => range(slot.triggers, 'início', 'fim'))],
    ['Vibração', set(slot.rumble, () => [`Esquerdo ${percent(slot.rumble.left)}, direito ${percent(slot.rumble.right)}`])],
    ['Giroscópio', [slot.sixaxis.flag === 'enabled' ? `Move o analógico ${slot.sixaxis.mapping_type === 2 ? 'esquerdo' : 'direito'}, sensibilidade ${slot.sixaxis.sensitivity}` : 'Desligado']],
    ['Luzes', [
      ...(slot.led_dynamic.flag === 'enabled' ? [`Dinâmico: ${slot.led_dynamic.color}`] : []),
      ...(slot.led_hotwheel.flag === 'enabled' ? [`Anel de fogo: ${slot.led_hotwheel.color}`] : []),
      ...(slot.led_single.flag === 'enabled' ? [`Cor fixa: ${[...new Set(slot.led_single.colors)].slice(0, 4).join(', ')}`] : []),
    ]],
    ['Macros', macros?.length ? macros.map((m) => `${m.name || 'Sem nome'}, no botão ${button(m.trigger.replace('Menu', 'Start'))}`) : ['Nenhuma']],
    ['Controle virtual', virtual ? virtualLines(virtual) : ['O perfil não mexe nele']],
  ]
}
