// Regras do teste de reflexo. O sorteio, o relógio e o desenho ficam na tela.
export const ROUNDS = 5
export const REFLEX_BUTTONS = ['A', 'B', 'X', 'Y', 'Up', 'Down', 'Left', 'Right', 'LB', 'RB', 'LT', 'RT'] as const
export type ReflexButton = (typeof REFLEX_BUTTONS)[number]

export interface Reflex {
  // release: esperando soltar tudo; wait: nada aceso ainda; lit: valendo
  phase: 'idle' | 'release' | 'wait' | 'lit' | 'done'
  target: ReflexButton | null
  litAt: number
  times: number[]
  misses: number
  // a última rodada foi perdida por apertar antes da hora
  early: boolean
}

export type ReflexEvent =
  | { type: 'start' }
  | { type: 'released' }
  | { type: 'lit'; target: ReflexButton; t: number }
  // só os botões que acabaram de descer
  | { type: 'press'; ids: readonly string[]; t: number }
  | { type: 'cancel' }

export const IDLE_REFLEX: Reflex = { phase: 'idle', target: null, litAt: 0, times: [], misses: 0, early: false }

export function reflexStep(s: Reflex, e: ReflexEvent): Reflex {
  switch (e.type) {
    case 'start': return { ...IDLE_REFLEX, phase: 'release' }
    case 'cancel': return s.phase === 'done' ? s : IDLE_REFLEX
    case 'released': return s.phase === 'release' ? { ...s, phase: 'wait' } : s
    case 'lit': return s.phase === 'wait' ? { ...s, phase: 'lit', target: e.target, litAt: e.t, early: false } : s
    case 'press': {
      if (s.phase === 'wait') return { ...s, phase: 'release', early: true }
      if (s.phase !== 'lit') return s
      if (e.ids.length !== 1 || e.ids[0] !== s.target) return { ...s, misses: s.misses + 1 }
      const times = [...s.times, Math.round(e.t - s.litAt)]
      return { ...s, times, target: null, phase: times.length === ROUNDS ? 'done' : 'release' }
    }
  }
}

export const average = (times: readonly number[]) => Math.round(times.reduce((a, b) => a + b, 0) / times.length)
