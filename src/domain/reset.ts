// "Voltar ao padrão" de uma categoria só, com os mesmos valores de um perfil novo.
import { defaultSlot } from './record'
import type { ConfigDoc, Slot } from './types'

export type Section = 'buttons' | 'sticks' | 'triggers' | 'rumble' | 'leds' | 'gyro'

const KEYS: Record<Section, (keyof Slot)[]> = {
  buttons: ['mapping'], sticks: ['sticks'], triggers: ['triggers'], rumble: ['rumble', 'xinput_rumble'],
  leds: ['led_dynamic', 'led_hotwheel', 'led_single'], gyro: ['sixaxis'],
}

// as opções extras moram todas em special.features: cada categoria desliga só as suas
const FEATURES: Partial<Record<Section, string[]>> = {
  sticks: ['invert_LS_X', 'invert_LS_Y', 'invert_RS_X', 'invert_RS_Y', 'swap_sticks', 'swap_LS_dpad'],
  triggers: ['swap_triggers', 'trigger_rumble'],
  rumble: ['trigger_rumble'],
}

export function resetSection(slot: Slot, section: Section, gamepadMode: number): void {
  // defaultSlot só olha o modo e o perfil atual
  const doc = { gamepad_mode: gamepadMode, slots: [{ ...slot, macros: slot.macros ?? {}, sixaxis: slot.sixaxis ?? {} }] } as unknown as ConfigDoc
  const fresh = defaultSlot(doc, 0, '').slots[0]
  for (const key of KEYS[section]) Object.assign(slot, { [key]: fresh[key] })
  const own = FEATURES[section]
  const features = slot.special?.features
  if (own && Array.isArray(features)) slot.special.features = features.filter((f) => !own.includes(f))
}
