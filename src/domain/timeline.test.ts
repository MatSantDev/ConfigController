import { dropIndex, fitScale, headX, layout, moveTo, resized } from './timeline'
import type { Step } from './macros'

const s = (ms: number): Step => ({ ms, buttons: [], ls: [127, 127], rs: [127, 127] })
const equal = [s(100), s(100), s(100)]

it('a largura segue a duração, com um mínimo para dar para clicar', () => {
  expect(layout([s(100), s(10), s(200)], 1)).toEqual([{ x: 0, width: 100 }, { x: 100, width: 28 }, { x: 128, width: 200 }])
})

it('muda a duração de 10 em 10 ms, dentro do que o controle aceita', () => {
  expect(resized(50, 23, 1)).toBe(70)
  expect(resized(50, 40, 0.5)).toBe(130)
  expect(resized(50, -500, 1)).toBe(10)
  expect(resized(65530, 100, 1)).toBe(65535)
  // diminuir nunca aumenta um passo curto
  expect(resized(4, -30, 1)).toBe(4)
})

it('sem arrastar, um tempo gravado não é arredondado', () => {
  expect(resized(53, 0, 1)).toBe(53)
  expect(resized(0, 0, 1)).toBe(0)
})

it('acha onde o bloco solto entra', () => {
  const blocks = layout(equal, 1)
  expect(dropIndex(blocks, 0, 160)).toBe(1)
  expect(dropIndex(blocks, 0, 900)).toBe(2)
  expect(dropIndex(blocks, 2, -40)).toBe(0)
  expect(dropIndex(blocks, 1, 150)).toBe(1)
})

it('move para qualquer lugar sem mexer na lista original', () => {
  const list = ['a', 'b', 'c']
  expect(moveTo(list, 0, 2)).toEqual(['b', 'c', 'a'])
  expect(moveTo(list, 2, 0)).toEqual(['c', 'a', 'b'])
  expect(list).toEqual(['a', 'b', 'c'])
})

it('o marcador anda na proporção de cada bloco', () => {
  expect(headX(layout(equal, 1), equal, 1, 50)).toBe(150)
  // 10 ms num bloco de largura mínima
  expect(headX(layout([s(10)], 1), [s(10)], 0, 5)).toBe(14)
  expect(headX(layout([s(0)], 1), [s(0)], 0, 0)).toBe(0)
})

it('ajustada, a linha cabe mesmo com blocos na largura mínima', () => {
  const mixed = [s(16), s(60), s(800), s(90), s(400)]
  const width = (list: Step[], w: number) => layout(list, fitScale(list, w)).reduce((sum, b) => sum + b.width, 0)
  expect(width(mixed, 400)).toBeCloseTo(400)
  // não cabe nem com todos no mínimo: fica no mínimo
  expect(width(mixed, 100)).toBe(5 * 28)
})

it('a escala que cabe na tela é sempre um número útil', () => {
  expect(fitScale(equal, 600)).toBe(2)
  for (const scale of [fitScale([], 500), fitScale([s(0)], 500), fitScale(equal, 0)]) expect(scale).toBe(1)
})
