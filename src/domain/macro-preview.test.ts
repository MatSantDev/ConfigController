import { playAt, stepInput } from './macro-preview'
import type { Step } from './macros'

const s = (ms: number): Step => ({ ms, buttons: [], ls: [127, 127], rs: [127, 127] })
const two = [s(100), s(50)]

it('diz em que passo a macro está', () => {
  expect(playAt(two, 1, 0, 0)).toEqual({ index: 0, offset: 0 })
  expect(playAt(two, 1, 0, 120)).toEqual({ index: 1, offset: 20 })
  // o intervalo é só entre repetições
  expect(playAt(two, 1, 30, 150)).toBe('end')
})

it('repete com o intervalo entre as voltas', () => {
  expect(playAt(two, 2, 30, 160)).toBe('pause')
  expect(playAt(two, 2, 30, 190)).toEqual({ index: 0, offset: 10 })
  expect(playAt(two, 2, 30, 330)).toBe('end')
  expect(playAt(two, 'loop', 0, 150_000)).toEqual({ index: 0, offset: 0 })
})

it('passo de 0 ms é pulado, e uma macro sem duração não prende a tela', () => {
  expect(playAt([s(0), s(50)], 1, 0, 0)).toEqual({ index: 1, offset: 0 })
  expect(playAt([s(0)], 'loop', 0, 5)).toBe('end')
  expect(playAt([s(0)], 'loop', 40, 5)).toBe('pause')
  expect(playAt([], 'loop', 40, 5)).toBe('end')
})

it('campo de duração ou repetição apagado no meio da digitação não quebra a conta', () => {
  expect(playAt([s(NaN)], 1, 0, 5)).toBe('end')
  expect(playAt(two, 0, 0, 5)).toBe('end')
})

it('converte o passo para o desenho', () => {
  expect(stepInput({ ms: 1, buttons: ['A', 'LT'], ls: [127, 127], rs: [255, 0] }))
    .toEqual({ pressed: ['A'], lt: 1, rt: 0, left: [0, 0], right: [1, -1] })
})
