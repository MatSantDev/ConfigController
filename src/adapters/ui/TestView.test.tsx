import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TestView } from './TestView'

const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
beforeEach(() => {
  const pad = { id: '2dc8', connected: true, mapping: 'standard', buttons, axes: [0, 0, 0, 0] }
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
})
afterEach(() => {
  buttons.forEach((b) => Object.assign(b, { pressed: false, value: 0 }))
  Reflect.deleteProperty(navigator, 'getGamepads')
})

const frames = () => new Promise((ok) => setTimeout(ok, 60))
async function tap(i: number) {
  Object.assign(buttons[i]!, { pressed: true, value: 1 })
  await frames()
  Object.assign(buttons[i]!, { pressed: false, value: 0 })
  await frames()
}

it('marca os botões já testados, conta os toques e zera', async () => {
  const { container } = render(<TestView />)
  const list = screen.getByRole('list', { name: 'Botões testados' })
  expect(screen.getByText('Faltam 17 de 17')).toBeInTheDocument()

  await tap(0)
  await tap(0)
  await tap(8)
  expect(screen.getByText('Faltam 15 de 17')).toBeInTheDocument()
  expect(list).toHaveTextContent('Botão A ×2')
  expect(list).toHaveTextContent('Botão Menos (−) ×1')
  // o desenho guarda a marca depois de soltar
  expect(container.querySelector('[data-part="A"]')).toHaveClass('done')
  expect(container.querySelector('[data-part="Select"]')).toHaveClass('done')
  expect(container.querySelector('[data-part="B"]')).not.toHaveClass('done')

  await userEvent.click(screen.getByRole('button', { name: 'Zerar' }))
  expect(screen.getByText('Faltam 17 de 17')).toBeInTheDocument()
  expect(container.querySelector('[data-part="A"]')).not.toHaveClass('done')
})
