// Aplica o perfil de um jogo cadastrado, a pedido do processo principal: pela sessão da janela aberta ou,
// com ela fechada, por uma sessão própria numa página oculta.
import { ConfigSession, type Snapshot } from '../application/config-session'
import { findRule } from '../domain/games'
import type { SavedProfile } from '../domain/library'
import { DONGLE_PID } from '../hid/diagnose'
import { GamepadDrain } from './gamepad-drain'
import { download } from './ui/download'
import { collectLibraries, gameStore, profileStore } from './ui/library-store'
import { message } from './ui/app/useRun'
import { WebHidTransport, isConfigInterface } from './webhid'

export type GameResult =
  | { ok: true; written: boolean; profile: string; game: string; previous: number; virtual?: SavedProfile['virtual'] }
  | GameFailure

export type GameFailure = { ok: false; reason: 'sem-controle' | 'depois' | 'falha'; message: string }

export type RestoreResult =
  | { ok: true; written: boolean }
  | GameFailure

export const NO_CONTROLLER: GameFailure = { ok: false, reason: 'sem-controle', message: 'Ligue o controle para usar o perfil do jogo.' }
export const failed = (text: string): GameFailure => ({ ok: false, reason: 'falha', message: text })
// não deu agora, mas vale tentar de novo
export const later = (text: string): GameFailure => ({ ok: false, reason: 'depois', message: text })

export async function applyGame(session: ConfigSession, exe: string, needsBackup: boolean): Promise<GameResult & { snap?: Snapshot }> {
  const rule = findRule(gameStore.read(), exe)
  if (!rule) return failed(`${exe} não está na lista de jogos.`)
  const saved = profileStore.read().find((p) => p.name === rule.profile)
  if (!saved) return failed(`O perfil "${rule.profile}" não está mais na biblioteca.`)
  try {
    const { snap, written, previous } = await session.applyGameProfile(saved, async (current) => {
      if (!needsBackup) return
      const backup = { ...await session.backup(current.record, current.theme), bibliotecas: collectLibraries() }
      download('backup-ultimate2-antes-de-gravar.json', JSON.stringify(backup, null, 2))
    })
    return { ok: true, written, previous, profile: saved.name, game: rule.name, snap, ...(saved.virtual ? { virtual: saved.virtual } : {}) }
  } catch (e) {
    return failed(message(e))
  }
}

// fechado o jogo, volta ao perfil que estava ativo
export async function restoreGame(session: ConfigSession, slot: number): Promise<RestoreResult | GameFailure> {
  try {
    return { ok: true, written: await session.restoreSlot(slot) }
  } catch (e) {
    return failed(message(e))
  }
}

// sessão própria, só enquanto dura o pedido
async function hidden<T>(nav: Navigator, job: (session: ConfigSession) => Promise<T>): Promise<T | GameFailure> {
  const devices = ((await nav.hid?.getDevices?.()) ?? []).filter(isConfigInterface)
  // o cabo vale mais que o receptor, que responde mesmo com o controle desligado
  const device = devices.find((d) => d.productId !== DONGLE_PID) ?? devices[0]
  if (!device) return NO_CONTROLLER
  const session = new ConfigSession(new WebHidTransport(device), new GamepadDrain(() => nav.getGamepads()))
  try {
    await session.connect()
  } catch {
    return NO_CONTROLLER
  }
  try {
    return await job(session)
  } finally {
    await session.disconnect().catch(() => {})
  }
}

export const applyGameHidden = (exe: string, needsBackup: boolean, nav: Navigator = navigator) =>
  hidden(nav, async (session) => {
    const { snap: _, ...result } = await applyGame(session, exe, needsBackup)
    return result as GameResult
  })

export const restoreGameHidden = (slot: number, nav: Navigator = navigator) => hidden(nav, (session) => restoreGame(session, slot))
