import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'
import type { Wiring } from './wiring'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

function open() {
  const t = new DemoTransport()
  const wiring: Wiring = { supported: true, openKnown: async () => ({ session: new ConfigSession(t, t, FAST) }), openReal: async () => null, onInput: () => () => {} }
  return render(<App wiring={wiring} />)
}
const main = () => screen.getByRole('main')

afterEach(() => localStorage.clear())

it('alterna entre o layout lado a lado e o clássico, e lembra da escolha', async () => {
  const user = userEvent.setup()
  const first = open()
  await screen.findByText('Configuração lida do controle.')
  expect(main()).toHaveClass('workbench')
  await user.click(screen.getByRole('button', { name: 'Layout clássico' }))
  expect(main()).not.toHaveClass('workbench')
  first.unmount()

  open()
  await screen.findByText('Configuração lida do controle.')
  expect(main()).not.toHaveClass('workbench')
  await user.click(screen.getByRole('button', { name: 'Layout lado a lado' }))
  expect(main()).toHaveClass('workbench')
})
