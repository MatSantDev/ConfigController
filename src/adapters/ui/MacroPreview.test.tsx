import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Step } from '../../domain/macros'
import { MacroPreview } from './MacroPreview'
import { Pad } from './Pad'

const s = (ms: number, ...buttons: string[]): Step => ({ ms, buttons, ls: [127, 127], rs: [127, 127] })
const lit = () => [...document.querySelectorAll('.macro-preview .lit')].map((e) => e.getAttribute('data-part'))
const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

it('acende os botões da macro e para no fim', async () => {
  const onHead = vi.fn()
  render(<MacroPreview steps={[s(400, 'A'), s(100, 'LT')]} cycles={1} intervalMs={0} disabled={false} onHead={onHead} />)
  expect(document.querySelector('.macro-preview svg')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Ver prévia' }))
  await wait(100)
  expect(lit()).toEqual(['A'])
  expect(onHead).toHaveBeenLastCalledWith({ index: 0, offset: expect.any(Number) })
  await wait(700)
  expect(screen.getByRole('button', { name: 'Ver prévia' })).toBeInTheDocument()
  expect(onHead).toHaveBeenLastCalledWith(null)
})

it('a que repete continua até Parar', async () => {
  render(<MacroPreview steps={[s(50, 'B')]} cycles="loop" intervalMs={0} disabled={false} onHead={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ver prévia' }))
  await wait(300)
  expect(lit()).toEqual(['B'])
  await userEvent.click(screen.getByRole('button', { name: 'Parar' }))
  expect(document.querySelector('.macro-preview svg')).toBeNull()
})

it('mudar a macro ou ficar ocupado para a prévia', async () => {
  const props = { cycles: 'loop' as const, intervalMs: 0, onHead: () => {} }
  const steps = [s(50, 'B')]
  const view = render(<MacroPreview steps={steps} disabled={false} {...props} />)
  await userEvent.click(screen.getByRole('button', { name: 'Ver prévia' }))
  view.rerender(<MacroPreview steps={[s(60, 'B')]} disabled={false} {...props} />)
  expect(screen.getByRole('button', { name: 'Ver prévia' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Ver prévia' }))
  view.rerender(<MacroPreview steps={[s(60, 'B')]} disabled {...props} />)
  expect(screen.getByRole('button', { name: 'Ver prévia' })).toBeDisabled()
})

it('dois desenhos na página não dividem o recorte dos gatilhos', () => {
  render(<><Pad /><Pad /></>)
  const ids = [...document.querySelectorAll('clipPath')].map((c) => c.id)
  expect(ids).toHaveLength(4)
  expect(new Set(ids).size).toBe(4)
  for (const fill of document.querySelectorAll('.fill')) expect(ids).toContain(/#(.+)\)/.exec(fill.getAttribute('clip-path')!)![1])
})
