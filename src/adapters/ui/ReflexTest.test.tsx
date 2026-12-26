import { act, fireEvent, render, screen } from '@testing-library/react'
import { readSnapshot } from '../../input/snapshot'
import { ReflexTest } from './ReflexTest'

const idle = readSnapshot(null)
// 0 = A, 1 = B
const press = (i: number) => readSnapshot({ axes: [0, 0, 0, 0], mapping: 'standard', buttons: Array.from({ length: 17 }, (_, n) => ({ pressed: n === i, value: n === i ? 1 : 0 })) })

beforeEach(() => {
  vi.useFakeTimers()
  // sorteia sempre A, com a espera mínima de 1 s
  vi.spyOn(Math, 'random').mockReturnValue(0)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Começar' }))
const lit = () => document.querySelector('.reflex .lit')?.getAttribute('data-part')

function rounds(view: ReturnType<typeof render>, n: number, ms = 200) {
  for (let i = 0; i < n; i++) {
    pass(1050)
    expect(lit()).toBe('A')
    pass(ms)
    view.rerender(<ReflexTest snapshot={press(0)} ready />)
    view.rerender(<ReflexTest snapshot={idle} ready />)
  }
}

it('5 rodadas mostram a média e guardam o recorde', () => {
  const view = render(<ReflexTest snapshot={idle} ready />)
  start()
  rounds(view, 5)
  expect(screen.getByText(/^Média: 2\d\d ms/)).toBeInTheDocument()
  expect(Number(localStorage.getItem('reflexo-recorde'))).toBeGreaterThan(190)
  expect(screen.getByRole('button', { name: 'Jogar de novo' })).toBeInTheDocument()
})

it('sem espaço para guardar o recorde, o resultado aparece mesmo assim', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('cheio') })
  const view = render(<ReflexTest snapshot={idle} ready />)
  start()
  rounds(view, 5)
  expect(screen.getByText(/^Média: 2\d\d ms/)).toBeInTheDocument()
})

it('com erro não vale recorde', () => {
  const view = render(<ReflexTest snapshot={idle} ready />)
  start()
  pass(1050)
  view.rerender(<ReflexTest snapshot={press(1)} ready />)
  view.rerender(<ReflexTest snapshot={idle} ready />)
  pass(100)
  view.rerender(<ReflexTest snapshot={press(0)} ready />)
  view.rerender(<ReflexTest snapshot={idle} ready />)
  rounds(view, 4)
  expect(screen.getByText(/1 erro/)).toBeInTheDocument()
  expect(localStorage.getItem('reflexo-recorde')).toBeNull()
})

it('perder o foco cancela, e o botão que ia acender não acende', () => {
  render(<ReflexTest snapshot={idle} ready />)
  start()
  fireEvent.blur(window)
  pass(4000)
  expect(lit()).toBeUndefined()
  expect(screen.getByRole('button', { name: 'Começar' })).toBeEnabled()
})

it('sem controle não começa', () => {
  render(<ReflexTest snapshot={idle} ready={false} />)
  expect(screen.getByRole('button', { name: 'Começar' })).toBeDisabled()
})
