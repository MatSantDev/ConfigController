import { useEffect, useRef, useState } from 'react'
import { ConfigSession, type Plan } from '../core/application/config-session'
import { DemoTransport } from '../core/adapters/demo'
import { GamepadDrain } from '../core/adapters/gamepad-drain'
import { WebHidTransport, isConfigInterface } from '../core/adapters/webhid'
import { VID } from '../core/domain/packet'
import type { ConfigRecord } from '../core/domain/config-record'
import type { ConfigDoc, Slot } from '../core/domain/types'
import { diagnose, type Veredito } from '../hid/diagnose'
import { download } from './download'
import { createQueue } from './queue'

export interface Loaded {
  record: ConfigRecord
  theme: number | null
}

export interface Status {
  tone: 'info' | 'ok' | 'error'
  text: string
  report?: string
}

const FAILURES: Record<Veredito, string> = {
  ok: 'O canal foi encontrado, mas não abriu.',
  receptor: 'Só o receptor apareceu. Ligue o controle (botão Home) e conecte de novo.',
  'sem-canal': 'O dispositivo escolhido não tem um canal de configuração conhecido. Copie o relatório abaixo.',
  nenhum: 'Nenhum dispositivo foi escolhido. Confira se o controle está ligado, no cabo ou no receptor 2.4G.',
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function useController() {
  const session = useRef<ConfigSession | null>(null)
  const backedUp = useRef(false)
  const queue = useRef(createQueue()).current
  const [demo, setDemo] = useState(false)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [doc, setDoc] = useState<ConfigDoc | null>(null)
  const [theme, setTheme] = useState<number | null>(null)
  const [profile, setProfile] = useState<0 | 1 | 2>(0)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)

  const show = (next: Loaded) => {
    setLoaded(next)
    setDoc(next.record.toDoc())
    setTheme(next.theme)
    setPlan(null)
  }

  const reset = () => {
    session.current = null
    backedUp.current = false
    setLoaded(null)
    setDoc(null)
    setTheme(null)
    setPlan(null)
  }

  useEffect(() => {
    const hid = navigator.hid
    if (!hid) return
    const lost = (e: HIDConnectionEvent) => {
      if (e.device.vendorId !== VID || !session.current || !isConfigInterface(e.device)) return
      void session.current.disconnect().catch(() => {})
      reset()
      setStatus({ tone: 'error', text: 'O controle foi desconectado.' })
    }
    hid.addEventListener('disconnect', lost)
    return () => hid.removeEventListener('disconnect', lost)
  }, [])

  // toda operação com o controle passa por aqui: uma de cada vez, com o erro na tela
  const run = (text: string, job: () => Promise<Status | null>) => queue(() => perform(text, job))

  async function perform(text: string, job: () => Promise<Status | null>) {
    setBusy(true)
    setStatus({ tone: 'info', text })
    try {
      setStatus(await job())
    } catch (e) {
      setStatus({ tone: 'error', text: message(e) })
      // depois de uma falha, mostra o que ficou de verdade no controle
      if (session.current && loaded) await session.current.readConfig().then(show).catch(() => {})
    } finally {
      setBusy(false)
    }
  }

  // leitura em segundo plano: entra na mesma fila, sem apagar o aviso da tela
  const readMacro = (doc: ConfigDoc, slot: 0 | 1 | 2, index: number) =>
    queue(async () => (await session.current?.readMacro(doc, slot, index)) ?? [])

  async function open(next: ConfigSession, isDemo: boolean): Promise<Status> {
    const snap = await next.connect()
    session.current = next
    backedUp.current = false
    setDemo(isDemo)
    show(snap)
    const cur = snap.record.toDoc().cur_slot
    setProfile(cur === 1 || cur === 2 ? cur : 0)
    return { tone: 'ok', text: isDemo ? 'Modo demonstração: nada é enviado a um controle de verdade.' : 'Configuração lida do controle.' }
  }

  const connect = () =>
    run('Procurando o controle…', async () => {
      const devices = await navigator.hid.requestDevice({ filters: [{ vendorId: VID }] })
      const device = devices.find(isConfigInterface)
      if (!device) {
        const { veredito, relatorio } = diagnose(devices)
        return { tone: 'error', text: FAILURES[veredito], report: relatorio || undefined }
      }
      return open(new ConfigSession(new WebHidTransport(device), new GamepadDrain()), false)
    })

  const connectDemo = () =>
    run('Abrindo a demonstração…', () => {
      const t = new DemoTransport()
      return open(new ConfigSession(t, t), true)
    })

  const disconnect = () =>
    run('Desconectando…', async () => {
      await session.current?.disconnect()
      reset()
      return { tone: 'info', text: 'Desconectado.' }
    })

  function edit(fn: (slot: Slot) => void) {
    setDoc((old) => {
      if (!old) return old
      const next = structuredClone(old)
      fn(next.slots[profile])
      return next
    })
    setPlan(null)
  }

  function replaceDoc(next: ConfigDoc) {
    setDoc(next)
    setPlan(null)
  }

  let changes: string[] = []
  let problem = ''
  if (loaded && doc) {
    try {
      changes = loaded.record.withChanges(doc).changed
    } catch (e) {
      problem = message(e)
      changes = ['?']
    }
  }
  const themeChanged = loaded !== null && theme !== loaded.theme
  const dirty = changes.length > 0 || themeChanged

  function discard() {
    if (loaded) show(loaded)
    setStatus({ tone: 'info', text: 'Alterações descartadas.' })
  }

  function review() {
    const s = session.current
    if (!s || !loaded || !doc) return
    try {
      setPlan(s.planChanges(loaded.record, doc, loaded.theme, theme))
      setStatus(null)
    } catch (e) {
      setStatus({ tone: 'error', text: message(e) })
    }
  }

  // o primeiro salvamento de cada sessão baixa antes uma cópia do que está no controle
  async function autoBackup(s: ConfigSession, current: Loaded) {
    if (backedUp.current || demo) return
    download('backup-ultimate2-antes-de-salvar.json', JSON.stringify(await s.backup(current.record, current.theme), null, 2))
    backedUp.current = true
  }

  const save = () =>
    run('Salvando no controle… não desligue.', async () => {
      const s = session.current
      if (!s || !plan || !loaded) return null
      await autoBackup(s, loaded)
      show(await s.applyChanges(s.confirm(plan)))
      return { tone: 'ok', text: 'Gravado no controle e conferido na releitura.' }
    })

  // para operações que gravam direto (macros e restaurar)
  const write = (text: string, done: string, job: (s: ConfigSession, current: Loaded) => Promise<Loaded>) =>
    run(text, async () => {
      const s = session.current
      if (!s || !loaded) return null
      await autoBackup(s, loaded)
      show(await job(s, loaded))
      return { tone: 'ok', text: done }
    })

  return {
    demo, loaded, doc, theme, profile, busy, status, plan, changes, problem, themeChanged, dirty,
    session, readMacro, setProfile, setTheme, setStatus, setPlan, connect, connectDemo, disconnect, edit, replaceDoc, discard, review, save, write, run,
  }
}

export type Controller = ReturnType<typeof useController>
