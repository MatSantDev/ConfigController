import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readSnapshot } from '../../input/snapshot'
import { StickTest } from './StickTest'

const at = (x: number, y = 0) => readSnapshot({ axes: [x, y, 0, 0], buttons: [], mapping: 'standard' })
const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

it('mede o desvio parado e sugere a zona morta', async () => {
  const view = render(<StickTest snapshot={at(0.05)} ready dead={{ left: 0, right: 0 }} />)
  await userEvent.click(screen.getByRole('button', { name: 'Medir parado' }))
  view.rerender(<StickTest snapshot={at(0.08)} ready dead={{ left: 0, right: 0 }} />)
  view.rerender(<StickTest snapshot={at(0.02)} ready dead={{ left: 0, right: 0 }} />)
  await wait(2100)
  expect(screen.getByText('Maior desvio parado: 8%. Zona morta sugerida: 13.')).toBeInTheDocument()
  expect(screen.getByText('Maior desvio parado: 0%. Nenhum drift.')).toBeInTheDocument()
}, 10000)

it('avisa que a zona morta gravada esconde o drift pequeno', () => {
  render(<StickTest snapshot={at(0)} ready dead={{ left: 17, right: 0 }} />)
  expect(screen.getByText(/zona morta 17.*aparece como zero/)).toBeInTheDocument()
})

it('sem controle detectado não deixa medir', () => {
  render(<StickTest snapshot={at(0)} ready={false} dead={null} />)
  expect(screen.getByRole('button', { name: 'Medir parado' })).toBeDisabled()
})
