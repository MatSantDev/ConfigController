// @vitest-environment node
import { cleanMacros, cleanTurbo, extrasLine } from './bridge-extras.mjs'

const step = { ms: 50, buttons: ['A', 'LT'], ls: [0, 127], rs: [127, 255] }
const macro = { name: 'Pulo', trigger: ['LB', 'Up'], mode: 'hold', intervalMs: 20, steps: [step, { ...step, ms: 0, buttons: [] }] }

it('escreve a linha da ponte', () => {
  expect(extrasLine({})).toBe('extras - -')
  expect(extrasLine({ turbo: [{ button: 'A', hz: 10 }, { button: 'RT', hz: 5 }], macros: [macro, { ...macro, trigger: ['RB'], mode: 'toggle', steps: [step] }] }))
    .toBe('extras 4096:10,131072:5 257:h:20:50.69632.0.127.127.255;0.0.0.127.127.255|512:t:20:50.69632.0.127.127.255')
})

it('recusa a lista inteira se um item não serve para a linha', () => {
  expect(cleanTurbo([{ button: 'A', hz: 3 }])).toEqual([{ button: 'A', hz: 3 }])
  expect(cleanMacros([macro])).toEqual([macro])
  for (const bad of [null, 'x', [{ button: 'Z', hz: 3 }], [{ button: 'A', hz: 99 }]]) expect(cleanTurbo(bad)).toBeNull()
  for (const bad of [null, [{ ...macro, trigger: [] }], [{ ...macro, mode: 'x' }], [{ ...macro, steps: [{ ...step, ms: '5' }] }], [{ ...macro, steps: [{ ...step, ls: [0] }] }]]) {
    expect(cleanMacros(bad)).toBeNull()
  }
})
