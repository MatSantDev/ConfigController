import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfigSession } from '../../application/config-session'
import { DemoTransport } from '../demo'
import { App } from './App'

async function open() {
  const t = new DemoTransport()
  render(<App wiring={{ supported: true, openKnown: async () => null, openReal: async () => ({ session: new ConfigSession(t, t) }), onInput: () => () => {} }} />)
  await userEvent.click(screen.getByRole('button', { name: 'Conectar controle' }))
  await screen.findByRole('group', { name: 'Categorias' })
}

const go = (target: string) => fireEvent.click(document.querySelector(`svg.pad [data-go="${target}"]`) as Element)

describe('clicar no desenho', () => {
  afterEach(() => localStorage.clear())

  it.each([
    ['map-A', 'Botões'], ['map-Star', 'Botões'], ['map-P4', 'Botões'], ['map-P2', 'Botões'], ['map-Down', 'Botões'],
    ['sticks-right_start', 'Analógicos'], ['triggers-left_start', 'Gatilhos'],
  ])('a parte de %s abre %s no campo certo', async (field, title) => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Luzes' }))
    go(field)
    expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    expect(document.getElementById(field)).toHaveFocus()
    expect(document.getElementById(field)!.closest('[data-jumped]')).not.toBeNull()
  })

  it('o anel de LED abre Luzes', async () => {
    await open()
    go('leds')
    expect(screen.getByRole('heading', { level: 2, name: 'Luzes' })).toBeInTheDocument()
  })
})
