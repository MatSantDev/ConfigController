import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { ConfigSession } from '../../application/config-session'
import { parseGames, serializeGames } from '../../domain/games'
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

const celeste = { name: 'Celeste.exe', title: 'Celeste', source: 'Steam', path: 'C:\\s\\Celeste.exe', exes: ['C:\\s\\Celeste.exe'] }
const hades = { name: 'Hades.exe', title: 'Hades', source: 'Epic', path: 'C:\\e\\Hades.exe', exes: ['C:\\e\\Hades.exe', 'C:\\e\\HadesVulkan.exe'] }

function desktop(extra: Partial<NonNullable<Window['desktop']>> = {}) {
  const setGames = vi.fn()
  window.desktop = {
    setGames, scanStores: async () => [celeste, hades], scanFolder: async () => null, pickExe: async () => null,
    icon: async () => null, diary: async () => [], running: async () => [], battery: async () => ({ runs: [], now: { level: null, charging: false, hoursLeft: null }, uses: [] }), ...extra,
  }
  return setGames
}

async function games() {
  seed()
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Jogos' }))
}

it('adiciona à mão, avisa o processo principal e remove', async () => {
  const setGames = desktop({ pickExe: async () => celeste, running: async () => ['celeste.exe'] })
  await games()
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
  expect(await screen.findByText(/aberto agora/)).toBeInTheDocument()
  expect(setGames).toHaveBeenLastCalledWith(['Celeste.exe'])
  await userEvent.click(screen.getByRole('button', { name: 'Remover Celeste' }))
  expect(setGames).toHaveBeenLastCalledWith([])
})

it('procura, adiciona só os marcados com o .exe escolhido e não oferece de novo', async () => {
  const setGames = desktop()
  await games()
  await userEvent.click(screen.getByRole('button', { name: 'Procurar jogos' }))
  await userEvent.click(await screen.findByRole('checkbox', { name: /Hades/ }))
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Arquivo de Hades' }), 'C:\\e\\HadesVulkan.exe')
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar 1 jogo' }))
  expect(setGames).toHaveBeenLastCalledWith(['HadesVulkan.exe'])
  expect(screen.getByRole('combobox', { name: 'Perfil de Hades' })).toHaveValue('Fazenda')
  expect(screen.queryByRole('checkbox', { name: /Hades/ })).not.toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /Celeste/ })).toBeInTheDocument()
})

it('jogo cujo perfil sumiu pede outro, e a troca é guardada', async () => {
  desktop()
  localStorage.setItem('biblioteca-jogos', serializeGames([{ name: 'a.exe', profile: 'Sumido' }]))
  await games()
  const select = screen.getByRole('combobox', { name: 'Perfil de a' })
  expect(select).toHaveValue('')
  await userEvent.selectOptions(select, 'Fazenda')
  expect(parseGames(localStorage.getItem('biblioteca-jogos')!)).toEqual([{ name: 'a.exe', profile: 'Fazenda' }])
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

it('diário mostra o tempo por jogo, inclusive de quem saiu da lista, e "—" sem bateria', async () => {
  const now = Date.now()
  const HOUR = 3600_000
  desktop({ diary: async () => [
    { game: 'Celeste.exe', from: now - 3 * HOUR, to: now - HOUR, drop: 10, over: 2 * HOUR },
    { game: 'Antigo.exe', from: now - 10 * 24 * HOUR, to: now - 10 * 24 * HOUR + 25 * 60_000, drop: null, over: 0 },
  ] })
  localStorage.setItem('biblioteca-jogos', serializeGames([{ name: 'celeste.exe', profile: 'Fazenda', title: 'Celeste!' }]))
  await games()
  const row = async (name: RegExp) => [...(await screen.findByRole('row', { name })).children].map((c) => c.textContent)
  expect(await row(/^Celeste!/)).toEqual(['Celeste!', '2 h', '2 h', expect.any(String), '5% por hora'])
  expect(await row(/^Antigo/)).toEqual(['Antigo', '—', '25 min', expect.any(String), '—'])
})

it('diário vazio explica quando começa a contar', async () => {
  desktop()
  localStorage.setItem('biblioteca-jogos', serializeGames([{ name: 'a.exe', profile: 'Fazenda' }]))
  await games()
  expect(await screen.findByText(/Ainda vazio/)).toBeInTheDocument()
})
