// Turbo e macros na forma que a ponte lê (bridge/Engine.cs). Aqui só entra o que cabe na linha; os conflitos
// entre gatilhos são conferidos na tela (src/domain/virtual.ts).
const BITS = {
  Up: 1, Down: 2, Left: 4, Right: 8, Start: 0x10, Select: 0x20, L3: 0x40, R3: 0x80,
  LB: 0x100, RB: 0x200, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000, LT: 0x10000, RT: 0x20000,
}
const MODES = { once: 'o', hold: 'h', toggle: 't' }

const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const button = (b) => Object.hasOwn(BITS, b)
const mask = (buttons) => buttons.reduce((sum, b) => sum | BITS[b], 0)
const stick = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => whole(v, 0, 255))
const step = (s) => whole(s?.ms, 0, 0xffff) && Array.isArray(s.buttons) && s.buttons.every(button) && stick(s.ls) && stick(s.rs)
const turbo = (t) => button(t?.button) && whole(t.hz, 1, 20)
const macro = (m) => Array.isArray(m?.trigger) && whole(m.trigger.length, 1, 2) && m.trigger.every(button) && Object.hasOwn(MODES, m.mode)
  && whole(m.intervalMs, 0, 0xffff) && Array.isArray(m.steps) && whole(m.steps.length, 1, 200) && m.steps.every(step)

// null = não serve
export const cleanTurbo = (list) => (Array.isArray(list) && list.every(turbo) ? list : null)
export const cleanMacros = (list) => (Array.isArray(list) && list.length <= 50 && list.every(macro) ? list : null)

export function extrasLine({ turbo: turbos = [], macros = [] }) {
  const pulses = turbos.map((t) => `${BITS[t.button]}:${t.hz}`).join(',')
  const played = macros.map((m) => {
    const steps = m.steps.map((s) => [s.ms, mask(s.buttons), ...s.ls, ...s.rs].join('.')).join(';')
    return `${mask(m.trigger)}:${MODES[m.mode]}:${m.intervalMs}:${steps}`
  }).join('|')
  return `extras ${pulses || '-'} ${played || '-'}`
}
