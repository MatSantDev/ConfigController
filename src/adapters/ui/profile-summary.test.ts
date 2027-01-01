import { ConfigRecord } from '../../domain/config-record'
import type { SavedProfile } from '../../domain/library'
import { CFG_SIZE } from '../../domain/packet'
import { defaultSlot } from '../../domain/record'
import { summarize } from './profile-summary'

function saved(change: (p: SavedProfile) => void = () => {}): SavedProfile {
  const blank = ConfigRecord.fromBytes(new Uint8Array(CFG_SIZE)).toDoc()
  const { macros: _, ...slot } = defaultSlot({ ...blank, gamepad_mode: 2 }, 0, 'x').slots[0]
  const profile: SavedProfile = { name: 'RL', mode: 2, slot }
  change(profile)
  return profile
}
const of = (p: SavedProfile) => Object.fromEntries(summarize(p))

it('perfil de fábrica: nenhum botão trocado, sem macros e sem controle virtual', () => {
  const s = of(saved())
  expect(s['Botões']).toEqual(['Nenhum botão trocado'])
  expect(s['Macros']).toEqual(['Nenhuma'])
  expect(s['Controle virtual']).toEqual(['O perfil não mexe nele'])
  expect(s['Analógicos']![0]).toMatch(/^Esquerdo: zona morta \d+, alcance \d+$/)
})

it('mostra o que foi mudado', () => {
  const s = of(saved((p) => {
    p.slot.mapping.A = 'B'
    p.slot.mapping.P1 = 'LB+RB'
    p.slot.special.features = ['invert_RS_Y']
    p.macros = [{ index: 0, name: 'Pulo duplo', trigger: 'P2', cycles: 1, intervalMs: 0, steps: [] }]
    p.virtual = { dpad: true, lx: 5, ly: 15, rx: 0, ry: 0 }
  }))
  expect(s['Botões']).toEqual(['A → B', 'PR → LB + RB'])
  expect(s['Analógicos']).toContain('Inverter RS Y')
  expect(s['Macros']).toEqual(['Pulo duplo, no botão PL'])
  expect(s['Controle virtual']).toEqual(['Direcional como analógico: sim', 'Zona morta esquerdo: horizontal 5%, vertical 15%', 'Zona morta direito: horizontal 0%, vertical 0%'])
})

it('lista os turbos e as macros do controle virtual', () => {
  const step = { ms: 50, buttons: ['A'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }
  const s = of(saved((p) => {
    p.virtual = { dpad: false, lx: 0, ly: 0, rx: 0, ry: 0, turbo: [{ button: 'X', hz: 12 }], macros: [{ name: 'Pulo', trigger: ['LB', 'Up'], mode: 'hold', intervalMs: 0, steps: [step] }] }
  }))
  expect(s['Controle virtual']).toContain('Turbo no X: 12 por segundo')
  expect(s['Controle virtual']).toContain('Macro Pulo: LB + Direcional cima, enquanto segura')
})

it('diz o que cada entrada vira no teclado e mouse', () => {
  const virtual = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0, mode: 'keys' as const, keys: { speed: 5, left: 'wasd' as const, right: 'mouse' as const, buttons: { A: 'Space' } } }
  const lines = summarize({ ...saved(), virtual }).find(([title]) => title === 'Controle virtual')![1]
  expect(lines).toContain('Controle vira teclado e mouse')
  expect(lines).toContain('A: Espaço')
  expect(lines).toContain('Analógico esquerdo: W A S D')
  expect(lines.join()).not.toContain('Direcional como analógico')
})
