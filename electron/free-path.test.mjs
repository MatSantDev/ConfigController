import { join } from 'node:path'
import { freePath } from './free-path.mjs'

it('não passa por cima de um arquivo que já existe', () => {
  const taken = new Set([join('d', 'b.json'), join('d', 'b (2).json')])
  expect(freePath(join('d', 'b.json'), (p) => taken.has(p))).toBe(join('d', 'b (3).json'))
  expect(freePath(join('d', 'c.json'), (p) => taken.has(p))).toBe(join('d', 'c.json'))
})
