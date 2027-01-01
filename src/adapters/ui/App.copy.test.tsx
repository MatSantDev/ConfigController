import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { decode, defaultSlot, encode } from '../../domain/record'
import { DemoTransport, demoRecord } from '../demo'
import { App } from './App'

// dois perfis prontos que só diferem num botão: sem a trava, o salvamento automático gravaria a cópia sozinho
function twoProfiles() {
  const base = demoRecord()
  const doc = defaultSlot(decode(base), 1, 'Outro')
  doc.slots[0].mapping.A = 'B'
  return encode(doc, base).record
}
const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }
afterEach(() => localStorage.clear())

it('copia o perfil na tela e espera a revisão, mesmo com salvamento automático', async () => {
  localStorage.setItem('salvar-auto', '1')
  const t = new DemoTransport(twoProfiles())
  const user = userEvent.setup()
  render(<App wiring={{ supported: true, openKnown: async () => ({ session: new ConfigSession(t, t, FAST) }), openReal: async () => null, onInput: () => () => {} }} />)
  await screen.findByText('Configuração lida do controle.')
  await user.click(screen.getByRole('button', { name: 'Perfis' }))
  await user.click(screen.getByRole('button', { name: 'Copiar para o Perfil 2' }))
  expect(screen.getByText(/Perfil 1 copiado para o Perfil 2/)).toBeInTheDocument()
  await act(() => new Promise<void>((r) => setTimeout(r, 1300)))
  expect(screen.getByRole('button', { name: 'Revisar e gravar' })).toBeInTheDocument()
}, 10000)
