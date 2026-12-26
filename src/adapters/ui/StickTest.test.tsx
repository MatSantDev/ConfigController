import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readSnapshot } from '../../input/snapshot'
import { parseDrift, serializeDrift } from '../../domain/drift-log'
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

describe('histórico', () => {
  afterEach(() => localStorage.clear())
  const rows = () => screen.queryAllByRole('row').slice(1).map((r) => r.textContent)

  async function measure(x: number, dead: { left: number; right: number } | null) {
    render(<StickTest snapshot={at(x)} ready dead={dead} />)
    await userEvent.click(screen.getByRole('button', { name: 'Medir parado' }))
    await wait(2100)
  }

  it('medir guarda uma linha com data, e apagar tira só ela', async () => {
    localStorage.setItem('historico-drift', serializeDrift([{ t: Date.UTC(2026, 0, 5, 15), left: 0.031, right: 0.02, dead: { left: 0, right: 0 } }]))
    await measure(0.08, { left: 0, right: 0 })
    expect(rows()).toHaveLength(2)
    // a mais nova em cima
    expect(rows()[0]).toContain('8%')
    expect(screen.getByRole('img', { name: /Drift/ })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: /^Apagar a medição/ })[0]!)
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toContain('3,1%')
    expect(parseDrift(localStorage.getItem('historico-drift')!)).toHaveLength(1)
  }, 10000)

  it('analógico tocado na medição: avisa e não guarda', async () => {
    await measure(0.6, { left: 0, right: 0 })
    expect(screen.getByText(/analógico foi mexido/)).toBeInTheDocument()
    expect(rows()).toHaveLength(0)
  }, 10000)

  it('com zona morta gravada a linha sai marcada', async () => {
    await measure(0, { left: 17, right: 0 })
    expect(rows()[0]).toContain('zona morta 17')
  }, 10000)

  it('sem espaço para guardar: avisa e mostra o resultado mesmo assim', async () => {
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('cheio') })
    await measure(0.08, { left: 0, right: 0 })
    full.mockRestore()
    expect(screen.getByText(/Maior desvio parado: 8%/)).toBeInTheDocument()
    expect(screen.getByText(/não foi possível guardar/i)).toBeInTheDocument()
  }, 10000)

  it('relógio atrasado depois de medir: o gráfico continua em ordem', () => {
    const zero = { left: 0, right: 0 }
    localStorage.setItem('historico-drift', serializeDrift([{ t: Date.UTC(2026, 5, 9, 15), left: 0.03, right: 0, dead: zero }, { t: Date.UTC(2026, 0, 5, 15), left: 0.05, right: 0, dead: zero }]))
    render(<StickTest snapshot={at(0)} ready dead={null} />)
    expect(screen.getByText(/^De 05\/01\/26.* a 09\/06\/26/)).toBeInTheDocument()
  })

  it('histórico ilegível: a tela abre e guarda a cópia', () => {
    localStorage.setItem('historico-drift', '{quebrado')
    render(<StickTest snapshot={at(0)} ready dead={null} />)
    expect(rows()).toHaveLength(0)
    expect(localStorage.getItem('historico-drift-ilegivel')).toBe('{quebrado')
  })
})
