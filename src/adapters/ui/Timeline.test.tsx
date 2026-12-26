import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Step } from '../../domain/macros'
import { Timeline } from './Timeline'

// o jsdom só aceita capturar um ponteiro de verdade
beforeAll(() => { HTMLElement.prototype.setPointerCapture = () => {} })

const s = (ms: number, ...buttons: string[]): Step => ({ ms, buttons, ls: [127, 127], rs: [127, 127] })

// sem largura no jsdom, a escala é 1 px por ms
function setup(start: Step[], { disabled = false, opened = null as number | null } = {}) {
  const calls = vi.fn()
  let steps = start
  let replace: (next: Step[]) => void = () => {}
  function Host() {
    const [list, setList] = useState(start)
    const [open, setOpen] = useState<number | null>(opened)
    steps = list
    replace = setList
    return <Timeline steps={list} open={open} onOpen={setOpen} capturing={null} onCapture={() => {}} disabled={disabled}
      setSteps={(next) => { calls(); setList(next) }} />
  }
  render(<Host />)
  const block = (i: number) => screen.getAllByRole('button', { name: /^Passo \d/ })[i]!
  return { calls, block, edge: (i: number) => document.querySelectorAll('[data-edge]')[i]!, now: () => steps, replace: (next: Step[]) => replace(next) }
}

const order = (steps: Step[]) => steps.map((x) => x.buttons[0]).join('')
const abc = () => [s(100, 'A'), s(100, 'B'), s(100, 'X')]

function drag(el: Element, dx: number, end: 'pointerUp' | 'pointerCancel' = 'pointerUp') {
  fireEvent.pointerDown(el, { clientX: 10, button: 0 })
  fireEvent.pointerMove(el, { clientX: 10 + dx / 2 })
  fireEvent.pointerMove(el, { clientX: 10 + dx })
  fireEvent[end](el, { clientX: 10 + dx })
  if (end === 'pointerUp') fireEvent.click(el)
}

it('arrastar a borda muda a duração uma vez só', () => {
  const t = setup([s(50, 'A')])
  drag(t.edge(0), 40)
  expect(t.now()[0]!.ms).toBe(90)
  expect(t.calls).toHaveBeenCalledTimes(1)
})

it('arrastar o bloco muda a ordem e o passo aberto continua o mesmo', () => {
  const t = setup(abc(), { opened: 1 })
  drag(t.block(0), 210)
  expect(order(t.now())).toBe('BXA')
  expect(t.calls).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { expanded: true })).toHaveAccessibleName('Passo 1: B, 100 ms')
})

it('Esc ou o sistema interrompendo o arrasto não muda nada', () => {
  const t = setup(abc())
  drag(t.block(0), 180, 'pointerCancel')
  fireEvent.pointerDown(t.edge(0), { clientX: 0, button: 0 })
  fireEvent.pointerMove(t.edge(0), { clientX: 60 })
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.pointerUp(t.edge(0), { clientX: 60 })
  expect(t.calls).not.toHaveBeenCalled()
  expect(order(t.now())).toBe('ABX')
})

it('macro trocada no meio do arrasto: o que chegou fica como está', async () => {
  const { act } = await import('@testing-library/react')
  const t = setup(abc())
  fireEvent.pointerDown(t.block(0), { clientX: 0, button: 0 })
  fireEvent.pointerMove(t.block(0), { clientX: 180 })
  act(() => t.replace([s(30, 'Y'), s(40, 'LB')]))
  fireEvent.pointerUp(t.block(0), { clientX: 180 })
  expect(order(t.now())).toBe('YLB')
  expect(t.calls).not.toHaveBeenCalled()
})

it('mexer 2 px é clique: abre o passo', () => {
  const t = setup(abc())
  drag(t.block(1), 2)
  expect(t.block(1)).toHaveAttribute('aria-expanded', 'true')
  expect(t.calls).not.toHaveBeenCalled()
})

it('arrastar e soltar no mesmo lugar não abre nem edita', () => {
  const t = setup(abc())
  drag(t.block(1), 20)
  expect(t.block(1)).toHaveAttribute('aria-expanded', 'false')
  expect(t.calls).not.toHaveBeenCalled()
})

it('Alt+seta move e Shift+seta muda 10 ms', () => {
  const t = setup(abc())
  fireEvent.keyDown(t.block(0), { key: 'ArrowRight', altKey: true })
  expect(order(t.now())).toBe('BAX')
  expect(t.block(1)).toHaveFocus()
  fireEvent.keyDown(t.block(1), { key: 'ArrowRight', shiftKey: true })
  expect(t.now()[1]!.ms).toBe(110)
  fireEvent.keyDown(t.block(0), { key: 'ArrowLeft', altKey: true })
  expect(order(t.now())).toBe('BAX')
})

it('desabilitada ainda abre o passo com um clique', () => {
  const t = setup(abc(), { disabled: true })
  drag(t.block(1), 0)
  expect(t.block(1)).toHaveAttribute('aria-expanded', 'true')
})

it('desabilitada ignora arrasto e teclado', () => {
  const t = setup(abc(), { disabled: true })
  drag(t.edge(0), 40)
  fireEvent.keyDown(t.block(0), { key: 'ArrowRight', altKey: true })
  expect(t.calls).not.toHaveBeenCalled()
})

it('um clique na borda abre o passo, e depois de um arrasto dela o Enter funciona de primeira', () => {
  const t = setup(abc())
  drag(t.edge(1), 0)
  expect(t.block(1)).toHaveAttribute('aria-expanded', 'true')
  drag(t.edge(1), 40)
  expect(t.block(1)).toHaveAttribute('aria-expanded', 'true')
  fireEvent.click(t.block(0))
  expect(t.block(0)).toHaveAttribute('aria-expanded', 'true')
})

it('soltar rápido usa a posição de onde soltou', () => {
  const t = setup([s(50, 'A')])
  fireEvent.pointerDown(t.edge(0), { clientX: 10, button: 0 })
  fireEvent.pointerUp(t.edge(0), { clientX: 50 })
  expect(t.now()[0]!.ms).toBe(90)
})

it('segurar o bloco parado na beirada continua rolando', async () => {
  const t = setup(abc())
  const view = document.querySelector<HTMLElement>('.timeline-view')!
  view.getBoundingClientRect = () => ({ left: 0, right: 200 }) as DOMRect
  fireEvent.pointerDown(t.block(0), { clientX: 10, button: 0 })
  fireEvent.pointerMove(t.block(0), { clientX: 195 })
  const before = view.scrollLeft
  await waitFor(() => expect(view.scrollLeft).toBeGreaterThan(before + 30))
  fireEvent.pointerUp(t.block(0), { clientX: 195 })
})
