// Casos de uso da sessão de config, o fluxo do `u2ctl apply`: liga o dreno, lê primeiro, planeja,
// só grava plano confirmado e validado, manda commit pra flash e relê pra conferir.
import { ConfigRecord } from '../domain/config-record'
import type { ControllerInfo } from '../domain/packet'
import type { ConfigDoc } from '../domain/types'
import { ledTheme } from '../domain/values'
import { ControllerLink, NoAnswerError } from './link'
import type { LinkOpts } from './link'
import type { InputDrain, ReportChannel } from './ports'
import type { LiveInput } from '../domain/live-input'
import { fromHex, toHex } from './backup'
import type { Backup, BackupMacro } from './backup'
import { LOOP, XINPUT_MODE, isPresent, triggerName } from '../domain/macros'
import { STEP_SIZE, decodeSteps, planMacro } from '../domain/macros'
import type { MacroDraft, Step } from '../domain/macros'

export class VerifyError extends Error {
  name = 'VerifyError'
}

export interface Snapshot {
  info: ControllerInfo
  record: ConfigRecord
  theme: number | null
}

// o que muda sozinho enquanto a página está aberta
export interface Status {
  slot: number | null
  // null = não informado (cabo)
  battery: number | null
  edition: number | null
}

export interface Plan {
  base: ConfigRecord
  next: ConfigRecord
  changed: string[]
  // null = tema não muda
  theme: number | null
}

declare const confirmedBrand: unique symbol
export type ConfirmedPlan = Plan & { readonly [confirmedBrand]: true }

export class ConfigSession {
  private readonly link: ControllerLink
  // plano só vale uma vez e só se passou pelo confirm()
  private readonly confirmed = new WeakSet<Plan>()

  constructor(private readonly channel: ReportChannel, private readonly drain: InputDrain, opts: Partial<LinkOpts> = {}) {
    this.link = new ControllerLink(channel, opts)
  }

  async connect(): Promise<Snapshot> {
    // dreno antes do primeiro pedido: sem ele o firmware não atende o canal de config
    this.drain.start()
    try {
      await this.channel.open()
      return await this.readConfig()
    } catch (e) {
      await this.disconnect()
      throw e
    }
  }

  async disconnect(): Promise<void> {
    this.drain.stop()
    await this.channel.close()
  }

  onInput(cb: (input: LiveInput) => void): () => void {
    return this.drain.onInput(cb)
  }

  readConfig(): Promise<Snapshot> {
    return this.exclusive(() => this.readConfigNow())
  }

  private async readConfigNow(): Promise<Snapshot> {
    const info = await this.link.info()
    if (!info) throw new NoAnswerError('o controle não respondeu ao pedido de info')
    const record = ConfigRecord.fromBytes(await this.link.readConfig())
    return { info, record, theme: await this.link.getTheme() }
  }

  planChanges(base: ConfigRecord, doc: ConfigDoc, theme: number | null, nextTheme: number | null): Plan {
    const { next, changed } = base.withChanges(doc)
    const t = nextTheme === theme ? null : nextTheme
    return { base, next, changed, theme: t === null ? null : ledTheme(t) }
  }

  // chamado só pelo botão de confirmação da tela, depois de listar as mudanças
  confirm(plan: Plan): ConfirmedPlan {
    this.confirmed.add(plan)
    return plan as ConfirmedPlan
  }

  applyChanges(plan: ConfirmedPlan): Promise<{ record: ConfigRecord; theme: number | null }> {
    return this.exclusive(() => this.applyNow(plan))
  }

  // o botão de perfil pode ter sido apertado depois da leitura: gravar o cur_slot antigo desfaria a troca
  private async keepSlot(next: ConfigRecord): Promise<ConfigRecord> {
    const slot = await this.link.currentSlot()
    const doc = next.toDoc()
    if (slot === null || slot === doc.cur_slot) return next
    doc.cur_slot = slot
    return next.withChanges(doc).next
  }

  private async applyNow(plan: ConfirmedPlan): Promise<{ record: ConfigRecord; theme: number | null }> {
    if (!this.confirmed.delete(plan)) throw new Error('plano sem confirmação, nada foi gravado')
    let record = plan.base
    if (plan.changed.length) {
      plan.next.assertWritableOver(plan.base)
      const next = await this.keepSlot(plan.next)
      await this.link.writeConfig(next.toBytes())
      record = ConfigRecord.fromBytes(await this.link.readConfig())
      if (!record.equals(next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração. O tema não foi mexido.')
    }
    const theme = plan.theme === null ? await this.link.getTheme() : await this.setThemeNow(plan.theme)
    return { record, theme }
  }

  setTheme(theme: number): Promise<number | null> {
    return this.exclusive(() => this.setThemeNow(theme))
  }

  private async setThemeNow(theme: number): Promise<number | null> {
    await this.link.setTheme(ledTheme(theme))
    return this.link.getTheme()
  }

  // as respostas só casam pelo número do comando: duas conversas ao mesmo tempo se misturam
  private queue: Promise<unknown> = Promise.resolve()

  private exclusive<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job)
    this.queue = next.catch(() => {})
    return next
  }

  readMacro(doc: ConfigDoc, slot: 0 | 1 | 2, index: number): Promise<Step[]> {
    return this.exclusive(() => this.readMacroNow(doc, slot, index))
  }

  status(): Promise<Status> {
    return this.exclusive(async () => ({
      slot: await this.link.currentSlot(),
      battery: await this.link.battery(),
      edition: await this.link.edition(),
    }))
  }

  private async readMacroNow(doc: ConfigDoc, slot: 0 | 1 | 2, index: number): Promise<Step[]> {
    const steps = doc.slots[slot].macros.records[index]?.max_steps ?? 0
    if (!steps || steps > 200) return []
    return decodeSteps(await this.link.readMacro(doc.gamepad_mode, slot, index, steps * STEP_SIZE))
  }

  // Ordem do macros.py: esconde o registro antigo, grava e confere os passos, só então grava o registro.
  // Assim uma gravação interrompida nunca deixa uma macro apontando para flash apagada.
  saveMacro(base: ConfigRecord, draft: MacroDraft): Promise<ConfigRecord> {
    return this.exclusive(() => this.saveMacroNow(base, draft))
  }

  private async saveMacroNow(base: ConfigRecord, draft: MacroDraft): Promise<ConfigRecord> {
    const { next, bytes } = planMacro(base.toDoc(), draft)
    const hidden = base.toDoc()
    const old = hidden.slots[draft.slot].macros.records[draft.index]
    if (old) old.max_steps = 0
    const hiddenRecord = base.withChanges(hidden)
    const current = hiddenRecord.changed.length ? await this.writeVerified(hiddenRecord.next, base) : base

    if (bytes.length) {
      const mode = next.gamepad_mode
      await this.link.writeMacro(mode, draft.slot, draft.index, bytes)
      const back = await this.link.readMacro(mode, draft.slot, draft.index, bytes.length)
      if (!back.every((b, i) => b === bytes[i])) throw new VerifyError('Conferência falhou: os passos da macro voltaram diferentes.')
    }

    const final = current.withChanges(next)
    return final.changed.length ? this.writeVerified(final.next, current) : final.next
  }

  private async writeVerified(wanted: ConfigRecord, base: ConfigRecord): Promise<ConfigRecord> {
    wanted.assertWritableOver(base)
    const next = await this.keepSlot(wanted)
    await this.link.writeConfig(next.toBytes())
    const back = ConfigRecord.fromBytes(await this.link.readConfig())
    if (!back.equals(next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração.')
    return next
  }

  async backup(record: ConfigRecord, theme: number | null): Promise<Backup> {
    const doc = record.toDoc()
    const macros: BackupMacro[] = []
    for (const slot of [0, 1, 2] as const) {
      const { flag, macros: section } = doc.slots[slot]
      if (flag !== 'enabled' || section.flag !== 'enabled' || doc.gamepad_mode !== XINPUT_MODE) continue
      for (const [index, m] of section.records.entries()) {
        if (!isPresent(m)) continue
        macros.push({
          slot, index, name: m.name, trigger: triggerName(m), cycles: m.cycles_num === LOOP ? 'loop' : m.cycles_num,
          intervalMs: m.interval_ms, steps: await this.readMacro(doc, slot, index),
        })
      }
    }
    return { formato: 'ultimate2-backup-1', tema: theme, registro: toHex(record.toBytes()), macros }
  }

  // Regrava os campos conhecidos do backup sobre o que está no controle (o CRC é recalculado) e depois
  // as macros, pelo mesmo caminho seguro de sempre. A seção de macros do registro não é copiada direto.
  restore(base: ConfigRecord, backup: Backup): Promise<{ record: ConfigRecord; theme: number | null }> {
    return this.exclusive(() => this.restoreNow(base, backup))
  }

  private async restoreNow(base: ConfigRecord, backup: Backup): Promise<{ record: ConfigRecord; theme: number | null }> {
    const wanted = ConfigRecord.fromBytes(fromHex(backup.registro)).toDoc()
    const current = base.toDoc()
    for (const slot of [0, 1, 2] as const) wanted.slots[slot].macros = current.slots[slot].macros
    wanted.gamepad_mode = current.gamepad_mode
    const { next, changed } = base.withChanges(wanted)
    let record = changed.length ? await this.writeVerified(next, base) : base

    for (const slot of backup.macros ? ([0, 1, 2] as const) : []) {
      for (let index = 0; index < 4; index++) {
        const doc = record.toDoc()
        if (doc.gamepad_mode !== XINPUT_MODE || doc.slots[slot].flag !== 'enabled') continue
        const saved = backup.macros!.find((m) => m.slot === slot && m.index === index)
        const has = isPresent(doc.slots[slot].macros.records[index]!)
        if (!saved && !has) continue
        record = await this.saveMacroNow(record, saved ?? { slot, index, name: '', trigger: '', cycles: 1, intervalMs: 0, steps: [] })
      }
    }
    const theme = backup.tema === null ? await this.link.getTheme() : await this.setThemeNow(backup.tema)
    return { record, theme }
  }
}
