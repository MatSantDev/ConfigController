import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DpadStick } from './DpadStick'

function desktop(first: DpadStickState, after: DpadStickState = first) {
  const set = vi.fn(async () => after)
  window.desktop = { dpadStick: async () => first, setDpadStick: set } as unknown as NonNullable<Window['desktop']>
  return set
}
afterEach(() => void Reflect.deleteProperty(window, 'desktop'))

it('no navegador o cartão não aparece', () => {
  const { container } = render(<DpadStick />)
  expect(container).toBeEmptyDOMElement()
})

it('liga pelo botão e mostra que está esperando o controle', async () => {
  const set = desktop({ on: false, status: 'off', missing: [] }, { on: true, status: 'waiting', missing: [] })
  render(<DpadStick />)
  const toggle = await screen.findByRole('switch', { name: 'Direcional como analógico esquerdo' })
  expect(toggle).not.toBeChecked()
  await userEvent.click(toggle)
  expect(set).toHaveBeenCalledWith(true)
  expect(await screen.findByText(/Esperando o controle/)).toBeInTheDocument()
  expect(toggle).toBeChecked()
})

it('sem os drivers, diz o que falta e abre a página oficial de cada um', async () => {
  desktop({ on: true, status: 'missing', missing: ['vigem', 'hidhide'] })
  render(<DpadStick />)
  expect(await screen.findByRole('link', { name: 'ViGEmBus' })).toHaveAttribute('href', 'https://github.com/nefarius/ViGEmBus/releases/latest')
  expect(screen.getByRole('link', { name: 'HidHide' })).toHaveAttribute('href', 'https://github.com/nefarius/HidHide/releases/latest')
})

it('mostra o erro que veio do app', async () => {
  desktop({ on: true, status: 'error', missing: [], message: 'A ponte do controle virtual parou.' })
  render(<DpadStick />)
  expect(await screen.findByText('A ponte do controle virtual parou.')).toBeInTheDocument()
})
