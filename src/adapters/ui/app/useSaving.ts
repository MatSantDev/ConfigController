// tudo que grava no controle: o plano das edições, a revisão, o salvamento automático, macros e backup
import { useEffect, useState, type Dispatch, type MutableRefObject } from 'react'
import type { ConfigSession, Plan, Snapshot } from '../../../application/config-session'
import type { Backup } from '../../../application/backup'
import type { MacroDraft } from '../../../domain/macros'
import type { ProfileMacro } from '../../../domain/library'
import type { ConfigDoc } from '../../../domain/types'
import type { ProfileIndex } from '../../../domain/values'
import { download } from '../download'
import { collectLibraries } from '../library-store'
import type { Action, State } from '../state'
import { message, type Run } from './useRun'

// espera parar de mexer antes de gravar sozinho
const AUTO_MS = 1000
const AUTO_KEY = 'salvar-auto'
// criar, apagar ou refazer um perfil inteiro sempre pede revisão
const needsReview = (changed: ReadonlySet<string>) =>
  [...changed].some((p) => p.endsWith('/flag')) || [...changed].filter((p) => !p.includes('/led_')).length > 8

interface Params {
  session: ConfigSession | null
  s: State
  dispatch: Dispatch<Action>
  run: Run
  backedUp: MutableRefObject<boolean>
}

export function useSaving({ session, s, dispatch, run, backedUp }: Params) {
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem(AUTO_KEY) === '1')
  const snap = s.snap

  function changeAutoSave(on: boolean) {
    localStorage.setItem(AUTO_KEY, on ? '1' : '0')
    setAutoSave(on)
  }

  // o plano é puro (só compara registro), dá pra montar a cada render e contar o q tá staged
  function draft(): { plan: Plan; count: number } | { problem: string } | null {
    if (!snap || !session) return null
    try {
      const sets = ([0, 1, 2] as const).flatMap((slot) => (s.macros[slot] ? [{ slot, macros: s.macros[slot] }] : []))
      const plan = session.planChanges(snap.record, s.doc as ConfigDoc, snap.theme, s.theme, sets)
      return { plan, count: plan.changed.length + (plan.theme === null ? 0 : 1) + plan.macros.length }
    } catch (e) {
      return { problem: message(e) }
    }
  }
  const pending = draft()
  const changed = new Set(pending && 'plan' in pending ? pending.plan.changed : [])

  async function downloadBackup(name: string) {
    const current = snap as Snapshot
    const backup: Backup = { ...await (session as ConfigSession).backup(current.record, current.theme), bibliotecas: collectLibraries() }
    download(name, JSON.stringify(backup, null, 2))
  }

  // antes da primeira gravação de cada conexão, baixa uma cópia do que está no controle
  async function firstBackup() {
    if (backedUp.current) return
    await downloadBackup('backup-ultimate2-antes-de-gravar.json')
    backedUp.current = true
  }

  // macros e restauração gravam direto; numa falha, relê para mostrar o que ficou no controle
  const writeNow = (text: string, done: string, job: (sess: ConfigSession, current: Snapshot) => Promise<{ record: Snapshot['record']; theme: number | null }>) =>
    run(text, async () => {
      const sess = session as ConfigSession
      await firstBackup()
      try {
        const out = await job(sess, snap as Snapshot)
        dispatch({ type: 'loaded', snap: { ...(snap as Snapshot), ...out }, text: done })
      } catch (e) {
        // se nem reler der certo, o erro que interessa ainda é o primeiro
        const read = await sess.readConfig().catch(() => null)
        if (read) dispatch({ type: 'loaded', snap: read, text: '' })
        throw e
      }
    })

  const saveMacro = (draft: MacroDraft, onWritten?: () => void) => writeNow('Gravando a macro… não desligue.', draft.steps.length ? 'Macro gravada e conferida.' : 'Macro apagada.',
    async (sess, current) => {
      const record = await sess.saveMacro(current.record, draft)
      onWritten?.()
      return { record, theme: current.theme }
    })

  const restore = (backup: Backup) => writeNow('Restaurando… não desligue.', 'Backup restaurado e conferido.',
    (sess, current) => sess.restore(current.record, backup))

  const exportBackup = () => run('Lendo tudo do controle…', async () => {
    await downloadBackup(`backup-ultimate2-${new Date().toLocaleDateString('sv-SE')}.json`)
    dispatch({ type: 'done', text: 'Backup baixado.' })
  })

  const confirm = () => run('Gravando, salvando na flash e relendo para conferir…', async () => {
    const sess = session as ConfigSession
    await firstBackup()
    const plan = s.plan as Plan
    try {
      dispatch({ type: 'written', ...await sess.applyChanges(sess.confirm(plan)) })
    } catch (e) {
      // com macros a gravação tem várias etapas: mostra o que de fato ficou no controle
      const read = plan.macros.length ? await sess.readConfig().catch(() => null) : null
      if (read) dispatch({ type: 'loaded', snap: read, text: '' })
      throw e
    }
  })

  // null = não deu para ler, e o motivo já está na barra de status
  async function readMacros(n: ProfileIndex): Promise<ProfileMacro[] | null> {
    // as que vieram de outra cópia e ainda não foram gravadas valem mais que as do controle
    if (s.macros[n]) return s.macros[n]
    let out: ProfileMacro[] | null = null
    await run('Lendo as macros do perfil…', async () => {
      out = await (session as ConfigSession).readProfileMacros((snap as Snapshot).record.toDoc(), n)
      dispatch({ type: 'done', text: 'Macros do perfil lidas.' })
    })
    return out
  }

  // gravação automática, só quando ligada; se falhar, desliga para não ficar tentando
  const autoPlan = autoSave && !s.holdAuto && pending && 'plan' in pending && pending.count > 0 && !needsReview(changed) ? pending.plan : null
  useEffect(() => {
    if (!autoPlan || s.phase !== 'ready') return
    const timer = setTimeout(() => void run('Salvando automaticamente…', async () => {
      try {
        const sess = session as ConfigSession
        await firstBackup()
        dispatch({ type: 'written', ...(await sess.applyChanges(sess.confirm(autoPlan))) })
      } catch (e) {
        changeAutoSave(false)
        throw e
      }
    }), AUTO_MS)
    return () => clearTimeout(timer)
  }, [autoSave, s.doc, s.theme, s.phase])

  return { autoSave, changeAutoSave, autoPlan, pending, changed, saveMacro, restore, exportBackup, confirm, readMacros }
}
