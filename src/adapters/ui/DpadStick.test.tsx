import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PRESETS } from '../../domain/virtual'
import { DpadStick } from './DpadStick'

const settings = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }
const off: DpadStickState = { on: false, status: 'off', missing: [], settings }

function desktop(first: DpadStickState, after: DpadStickState = first, axes: number[] | null = null) {
  const set = vi.fn(async () => after)
  const tune = vi.fn(async (patch: object) => ({ ...first, settings: { ...first.settings, ...patch } }))
  window.desktop = { dpadStick: async () => first, setDpadStick: set, tuneVirtual: tune, virtualAxes: async () => axes } as unknown as NonNullable<Window['desktop']>
  return { set, tune }
}
afterEach(() => void Reflect.deleteProperty(window, 'desktop'))

it('no navegador o cartão não aparece', () => {
  const { container } = render(<DpadStick />)
  expect(container).toBeEmptyDOMElement()
})

it('liga pelo botão e mostra que está esperando o controle', async () => {
  const { set } = desktop(off, { ...off, on: true, status: 'waiting' })
  render(<DpadStick />)
  const toggle = await screen.findByRole('switch', { name: 'Controle virtual' })
  expect(toggle).not.toBeChecked()
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  await userEvent.click(toggle)
  expect(set).toHaveBeenCalledWith(true)
  expect(await screen.findByText(/Esperando o controle/)).toBeInTheDocument()
  expect(toggle).toBeChecked()
})

it('marca o direcional e arrasta a zona morta de cada eixo', async () => {
  const { tune } = desktop({ ...off, on: true, status: 'waiting' })
  render(<DpadStick />)
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Direcional como analógico esquerdo' }))
  expect(tune).toHaveBeenLastCalledWith({ dpad: false })
  expect(screen.getAllByRole('slider')).toHaveLength(4)
  fireEvent.change(screen.getByRole('slider', { name: 'Esquerdo: andando para os lados, ignorar cima/baixo até' }), { target: { value: '15' } })
  expect(tune).toHaveBeenLastCalledWith({ ly: 15 })
})

it('mostra onde o controle real está e como o jogo recebe', async () => {
  // direita no máximo e um pouco para cima (no XInput, cima é positivo)
  desktop({ ...off, on: true, status: 'active', settings: { ...settings, ly: 15 } }, undefined, [32767, 3277, 0, 0, 0])
  render(<DpadStick />)
  expect(await screen.findByText('Controle: 100% direita, 10% cima → Jogo: 100% direita')).toBeInTheDocument()
})

it('sem os drivers, diz o que falta e abre a página oficial de cada um', async () => {
  desktop({ ...off, on: true, status: 'missing', missing: ['vigem', 'hidhide'] })
  render(<DpadStick />)
  expect(await screen.findByRole('link', { name: 'ViGEmBus' })).toHaveAttribute('href', 'https://github.com/nefarius/ViGEmBus/releases/latest')
  expect(screen.getByRole('link', { name: 'HidHide' })).toHaveAttribute('href', 'https://github.com/nefarius/HidHide/releases/latest')
})

it('mostra o erro que veio do app e pede para religar quando o virtual é o jogador 2', async () => {
  desktop({ ...off, on: true, status: 'error', message: 'A ponte do controle virtual parou.' })
  const { unmount } = render(<DpadStick />)
  expect(await screen.findByText('A ponte do controle virtual parou.')).toBeInTheDocument()
  unmount()
  desktop({ ...off, on: true, status: 'active', reconnect: true })
  render(<DpadStick />)
  expect(await screen.findByText(/Desligue e ligue o controle/)).toBeInTheDocument()
})

it('escolhe teclado e mouse com o modelo de área de trabalho', async () => {
  const { tune } = desktop({ ...off, on: true, status: 'waiting' })
  render(<DpadStick />)
  await userEvent.click(await screen.findByRole('radio', { name: 'Teclado e mouse' }))
  expect(tune).toHaveBeenLastCalledWith({ mode: 'keys', keys: PRESETS.desktop })
  expect(screen.getByRole('button', { name: 'Teclas' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: 'Turbo' })).not.toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: 'Direcional como analógico esquerdo' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Xbox 360' }))
  expect(tune).toHaveBeenLastCalledWith({ mode: 'xbox' })
})

it('diz quando o teclado e mouse está pausado', async () => {
  desktop({ ...off, on: true, status: 'active', paused: true, settings: { ...settings, mode: 'keys', keys: PRESETS.game } })
  render(<DpadStick />)
  expect(await screen.findByText(/^Pausado\./)).toBeInTheDocument()
})
