// Prévia dos 24 LEDs (12 por analógico). Aproximação dos efeitos do firmware, portada do drawing.py de origem.
import type { Slot } from './types'

const mix = (a: string, b: string, t: number) =>
  '#' + [1, 3, 5].map((i) => {
    const from = parseInt(a.slice(i, i + 2), 16)
    return Math.round(from + (parseInt(b.slice(i, i + 2), 16) - from) * t).toString(16).padStart(2, '0')
  }).join('')

// null = LED apagado
export function ledFrame(theme: number | null, slot: Slot, t: number): (string | null)[] {
  return Array.from({ length: 24 }, (_, i) => {
    if (theme === 4) return slot.led_single.colors[i] ?? null
    if (theme === 3) {
      const { color, bg_color, speed } = slot.led_hotwheel
      return (((i % 12) - t * speed * 1.2) % 12 + 12) % 12 < 3 ? color : bg_color
    }
    if (theme === 2) return mix(slot.led_dynamic.color, slot.led_dynamic.bg_color, (Math.sin(t * 2 + (i % 12) * 0.5) + 1) / 2)
    return null
  })
}

// onde o arco do LED i (0 a 11) começa, em graus anti-horários a partir da direita; cada um tem 22.
// Conferido no controle real: o primeiro fica embaixo.
export const ledArcStart = (i: number) => 272 - 30 * i
