import { afterEach, expect, it } from 'vitest'
import { ConfigSession } from '../application/config-session'
import { serializeGames } from '../domain/games'
import { serializeLibrary } from '../domain/library'
import { DemoTransport } from './demo'
import { applyGame, applyGameHidden } from './game'

afterEach(() => localStorage.clear())

async function connected() {
  const t = new DemoTransport()
  const session = new ConfigSession(t, t, { timeoutMs: 20, commitTimeoutMs: 20, settleMs: 0 })
  const doc = (await session.connect()).record.toDoc()
  const { macros: _, ...slot } = doc.slots[0]
  localStorage.setItem('biblioteca', serializeLibrary([{ name: 'Fazenda', mode: doc.gamepad_mode, slot }]))
  return session
}

const games = (profile: string) => localStorage.setItem('biblioteca-jogos', serializeGames([{ name: 'Stardew Valley.exe', profile }]))

it('perfil sumido: avisa e não grava', async () => {
  const session = await connected()
  games('Outro')
  expect(await applyGame(session, 'Stardew Valley.exe', false)).toEqual({ ok: false, reason: 'falha', message: 'O perfil "Outro" não está mais na biblioteca.' })
})

it('grava e diz o nome do perfil e do jogo', async () => {
  const session = await connected()
  games('Fazenda')
  expect(await applyGame(session, 'stardew valley.exe', false)).toMatchObject({ ok: true, written: true, profile: 'Fazenda', game: 'Stardew Valley.exe' })
})

it('sem aparelho, a página oculta diz sem-controle', async () => {
  const nav = { hid: { getDevices: async () => [] } } as unknown as Navigator
  expect(await applyGameHidden('a.exe', true, nav)).toEqual({ ok: false, reason: 'sem-controle', message: 'Ligue o controle para usar o perfil do jogo.' })
})
