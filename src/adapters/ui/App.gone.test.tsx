import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'
import type { Wiring } from './wiring'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }

async function connected() {
  const t = new DemoTransport()
  const plug = { on: true }
  const wiring: Wiring = {
    supported: true,
    openKnown: async () => null,
    openReal: async () => ({ session: new ConfigSession(t, t, FAST), present: async () => plug.on }),
    onInput: () => () => {},
  }
  const user = userEvent.setup()
  render(<App wiring={wiring} />)
  await user.click(screen.getByRole('button', { name: 'Conectar controle' }))
  await screen.findByText('Configuração lida do controle.')
  return { t, plug, user }
}

const landing = () => screen.queryByRole('heading', { name: /do seu jeito/ })

it('controle desligado ou tirado: volta sozinho para a tela inicial', async () => {
  const { t, plug, user } = await connected()
  await user.click(screen.getByRole('button', { name: 'Manual' }))
  plug.on = false
  await waitFor(() => expect(landing()).not.toBeNull(), { timeout: 4000 })
  expect(screen.getByRole('status')).toHaveTextContent(/Controle desligado/)
  expect(t.running).toBe(false)
}, 10000)

it('avisa que o que não foi gravado se perdeu', async () => {
  const { plug, user } = await connected()
  await user.selectOptions(screen.getByLabelText('A'), 'B')
  plug.on = false
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/não gravadas foram descartadas/), { timeout: 4000 })
}, 10000)

it('o botão Desconectar leva à tela inicial de qualquer aba, mesmo se fechar o canal falhar', async () => {
  const { t, user } = await connected()
  t.close = async () => { throw new Error('aparelho sumiu') }
  await user.click(screen.getByRole('button', { name: 'Teste ao vivo' }))
  await user.click(screen.getByRole('button', { name: 'Desconectar' }))
  expect(await screen.findByRole('heading', { name: /do seu jeito/ })).toBeInTheDocument()
})
