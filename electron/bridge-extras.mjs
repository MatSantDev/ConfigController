// Turbo, macros e teclas na forma que a ponte lê (bridge/Engine.cs). Aqui só entra o que cabe na linha; os conflitos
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

// código de varredura de cada tecla (estendida soma 256); 513 a 515 são os cliques
const CODES = {
  MouseLeft: 513, MouseRight: 514, MouseMiddle: 515,
  ...Object.fromEntries([...'QWERTYUIOP'].map((key, i) => [key, 16 + i])),
  ...Object.fromEntries([...'ASDFGHJKL'].map((key, i) => [key, 30 + i])),
  ...Object.fromEntries([...'ZXCVBNM'].map((key, i) => [key, 44 + i])),
  ...Object.fromEntries([...'1234567890'].map((key, i) => [key, 2 + i])),
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`F${i + 1}`, 59 + i])), F11: 87, F12: 88,
  Escape: 1, Backspace: 14, Tab: 15, Enter: 28, Ctrl: 29, Shift: 42, Alt: 56, Space: 57,
  Home: 327, Up: 328, PageUp: 329, Left: 331, Right: 333, End: 335, Down: 336, PageDown: 337, Insert: 338, Delete: 339, Win: 347,
}
const STICKS = { none: 'n', mouse: 'm', scroll: 's', wasd: 'w', arrows: 'a' }
const NO_KEYS = { speed: 5, left: 'none', right: 'none', buttons: {} }

const keys = (k) => whole(k?.speed, 1, 10) && Object.hasOwn(STICKS, k.left) && Object.hasOwn(STICKS, k.right)
  && typeof k.buttons === 'object' && k.buttons !== null && Object.entries(k.buttons).every(([input, out]) => button(input) && Object.hasOwn(CODES, out))
export const cleanKeys = (map) => (keys(map) ? map : null)

export function keysLine({ speed, left, right, buttons } = NO_KEYS) {
  const list = Object.entries(buttons).map(([input, out]) => `${BITS[input]}:${CODES[out]}`).join(',')
  return `teclas ${speed} ${STICKS[left]} ${STICKS[right]} ${list || '-'}`
}

export function extrasLine({ turbo: turbos = [], macros = [] }) {
  const pulses = turbos.map((t) => `${BITS[t.button]}:${t.hz}`).join(',')
  const played = macros.map((m) => {
    const steps = m.steps.map((s) => [s.ms, mask(s.buttons), ...s.ls, ...s.rs].join('.')).join(';')
    return `${mask(m.trigger)}:${MODES[m.mode]}:${m.intervalMs}:${steps}`
  }).join('|')
  return `extras ${pulses || '-'} ${played || '-'}`
}
