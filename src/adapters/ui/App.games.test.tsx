import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfigSession } from '../../application/config-session'
import { serializeLibrary } from '../../domain/library'
import { decode } from '../../domain/record'
import { DemoTransport, demoRecord } from '../demo'
import { App } from './App'

const FAST = { timeoutMs: 15, commitTimeoutMs: 15, settleMs: 0 }
afterEach(() => {
  localStorage.clear()
  delete window.desktop
})

async function open() {
  const t = new DemoTransport()
  render(<App wiring={{ supported: true, openKnown: async () => ({ session: new ConfigSession(t, t, FAST) }), openReal: async () => null, onInput: () => () => {} }} />)
  await screen.findByText('Configuração lida do controle.')
  return t
}

function seed() {
  const doc = decode(demoRecord())
  const { macros: _, ...slot } = doc.slots[0]
  localStorage.setItem('biblioteca', serializeLibrary([{ name: 'Fazenda', mode: doc.gamepad_mode, slot }]))
}

it('adiciona um jogo e avisa o processo principal', async () => {
  const setGames = vi.fn()
  window.desktop = { setGames }
  seed()
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Jogos' }))
  await userEvent.upload(screen.getByLabelText('Arquivo do jogo (.exe)'), new File([''], 'Stardew Valley.exe'))
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
  expect(setGames).toHaveBeenLastCalledWith(['Stardew Valley.exe'])
  await userEvent.click(screen.getByRole('button', { name: 'Apagar Stardew Valley.exe' }))
  expect(setGames).toHaveBeenLastCalledWith([])
})

it('sem window.desktop não mostra a aba Jogos', async () => {
  await open()
  expect(screen.queryByRole('button', { name: 'Jogos' })).not.toBeInTheDocument()
})

it('com edições não gravadas, o perfil do jogo não é aplicado', async () => {
  const t = await open()
  await userEvent.click(screen.getByRole('button', { name: 'Perfil' }))
  await userEvent.type(screen.getByRole('textbox', { name: 'Nome do perfil' }), 'x')
  const before = t.cfg.slice()
  expect(await window.applyGame!('a.exe', true)).toMatchObject({ ok: false, reason: 'depois', message: 'Há alterações não gravadas na tela: o perfil do jogo não foi aplicado.' })
  expect(t.cfg).toEqual(before)
})
