// Casos de uso da sessão de config, o fluxo do `u2ctl apply`: liga o dreno, lê primeiro, planeja,
// só grava plano confirmado e validado, manda commit pra flash e relê pra conferir.
import { ConfigRecord } from '../domain/config-record'
import { THEMES } from '../domain/packet'
import type { ControllerInfo } from '../domain/packet'
import type { ConfigDoc, Slot } from '../domain/types'
import { gamepadModeName, ledTheme } from '../domain/values'
import { ControllerLink, NoAnswerError } from './link'
import type { LinkOpts } from './link'
import type { InputDrain, ReportChannel } from './ports'
import type { LiveInput } from '../domain/live-input'
import { fromHex, toHex } from './backup'
import type { Backup, BackupMacro } from './backup'
import { STEP_SIZE, XINPUT_MODE, cyclesOf, decodeSteps, encodeSteps, isPresent, planMacro, triggerName } from '../domain/macros'
import type { MacroDraft, Step } from '../domain/macros'
import type { ProfileMacro, SavedProfile } from '../domain/library'
import { applySlot } from '../domain/copy-profile'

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

// macros que substituem todas as de um perfil
export interface MacroSet {
  slot: 0 | 1 | 2
  macros: ProfileMacro[]
}

export interface Plan {
  base: ConfigRecord
  next: ConfigRecord
  changed: string[]
  // null = tema não muda
  theme: number | null
  macros: MacroSet[]
}

declare const confirmedBrand: unique symbol
export type ConfirmedPlan = Plan & { readonly [confirmedBrand]: true }

// o perfil do controle que fica para os jogos
export const GAME_SLOT = 2

// o que o controle toca, para saber se duas listas de macros são a mesma
const signature = (macros: readonly ProfileMacro[]) => JSON.stringify([...macros].sort((a, b) => a.index - b.index)
  .map((m) => [m.index, m.name.slice(0, 16), m.trigger, m.cycles, m.intervalMs, Array.from(encodeSteps(m.steps))]))

const ERASED = '0xffffffff'

// Flash apagada volta com valores fora de faixa. Nessas seções só o flag importa: o resto fica como está no controle.
function keepErased(wanted: Slot, current: Slot): Slot {
  const out: Record<string, unknown> = { ...wanted }
  for (const [key, section] of Object.entries(wanted)) {
    if (typeof section === 'object' && !Array.isArray(section) && section.flag === ERASED) out[key] = { ...(current[key as keyof Slot] as object), flag: ERASED }
  }
  return out as unknown as Slot
}

const emptyMacro = (slot: 0 | 1 | 2, index: number): MacroDraft => ({ slot, index, name: '', trigger: '', cycles: 1, intervalMs: 0, steps: [] })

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

  planChanges(base: ConfigRecord, doc: ConfigDoc, theme: number | null, nextTheme: number | null, macros: readonly MacroSet[] = []): Plan {
    const { next, changed } = base.withChanges(doc)
    // perfil apagado depois da cópia não recebe macros
    const sets = macros.filter((m) => doc.slots[m.slot].flag === 'enabled')
    this.checkMacros(next.toDoc(), sets)
    const t = nextTheme === theme ? null : nextTheme
    return { base, next, changed, theme: t === null ? null : ledTheme(t), macros: sets }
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
    if (plan.macros.length) record = await this.replaceMacros(record, plan.macros)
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
    return final.changed.length ? this.writeVerified(final.next, current) : current
  }

  private async writeVerified(wanted: ConfigRecord, base: ConfigRecord): Promise<ConfigRecord> {
    wanted.assertWritableOver(base)
    const next = await this.keepSlot(wanted)
    await this.link.writeConfig(next.toBytes())
    const back = ConfigRecord.fromBytes(await this.link.readConfig())
    if (!back.equals(next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração.')
    return next
  }

  // Deixa o Perfil 3 igual ao perfil salvo e ativo. beforeWrite (o backup) só é chamado se houver o que
  // gravar, e fora da fila: ele mesmo usa o canal.
  async applyGameProfile(saved: SavedProfile, beforeWrite: (current: Snapshot) => Promise<void>): Promise<{ snap: Snapshot; written: boolean; previous: number }> {
    let previous = 0
    const plan = await this.exclusive(async () => {
      const snap = await this.readConfigNow()
      const current = snap.record.toDoc()
      previous = current.cur_slot
      if (saved.mode !== current.gamepad_mode) {
        throw new Error(`O perfil "${saved.name}" foi salvo no modo ${gamepadModeName(saved.mode)}: mude o modo do controle para usar.`)
      }
      const wanted = applySlot(current, saved.slot, GAME_SLOT, saved.name)
      wanted.cur_slot = GAME_SLOT
      const { next, changed } = snap.record.withChanges(wanted)
      // fora do XInput as macros não são lidas nem gravadas
      const sets: MacroSet[] = current.gamepad_mode === XINPUT_MODE ? [{ slot: GAME_SLOT, macros: saved.macros ?? [] }] : []
      this.checkMacros(next.toDoc(), sets)
      const have = sets.length ? await this.profileMacros(current, GAME_SLOT, (i) => this.readMacroNow(current, GAME_SLOT, i)) : []
      const macros = sets.length && signature(have) !== signature(sets[0]!.macros) ? sets : []
      return { snap, next, changed: changed.length > 0, macros }
    })
    if (!plan.changed && !plan.macros.length) return { snap: plan.snap, written: false, previous }
    await beforeWrite(plan.snap)
    const record = await this.exclusive(async () => {
      let record = plan.snap.record
      if (plan.changed) {
        plan.next.assertWritableOver(record)
        // sem keepSlot: aqui a troca do perfil ativo é o que se quer
        await this.link.writeConfig(plan.next.toBytes())
        record = ConfigRecord.fromBytes(await this.link.readConfig())
        if (!record.equals(plan.next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração.')
      }
      return this.replaceMacros(record, plan.macros)
    })
    return { snap: { ...plan.snap, record }, written: true, previous }
  }

  // Volta o perfil ativo depois de um jogo. Se ele já não for o dos jogos, foi trocado no botão: fica.
  restoreSlot(slot: number): Promise<boolean> {
    return this.exclusive(async () => {
      const { record } = await this.readConfigNow()
      const doc = record.toDoc()
      if (doc.cur_slot !== GAME_SLOT || slot === GAME_SLOT) return false
      doc.cur_slot = slot
      const { next } = record.withChanges(doc)
      await this.link.writeConfig(next.toBytes())
      if (!ConfigRecord.fromBytes(await this.link.readConfig()).equals(next)) throw new VerifyError('Conferência falhou: o controle devolveu outra configuração.')
      return true
    })
  }

  // as macros de um perfil, com os passos; fora do XInput eles não são lidos
  readProfileMacros(doc: ConfigDoc, slot: 0 | 1 | 2): Promise<ProfileMacro[]> {
    return this.profileMacros(doc, slot, (index) => this.readMacro(doc, slot, index))
  }

  // read separado: dentro da fila não dá para entrar nela de novo
  private async profileMacros(doc: ConfigDoc, slot: 0 | 1 | 2, read: (index: number) => Promise<Step[]>): Promise<ProfileMacro[]> {
    const { flag, macros: section } = doc.slots[slot]
    if (doc.gamepad_mode !== XINPUT_MODE || flag !== 'enabled' || section.flag !== 'enabled') return []
    const out: ProfileMacro[] = []
    for (const [index, m] of section.records.entries()) {
      if (!isPresent(m)) continue
      out.push({ index, name: m.name, trigger: triggerName(m), cycles: cyclesOf(m.cycles_num), intervalMs: m.interval_ms, steps: await read(index) })
    }
    return out
  }

  async backup(record: ConfigRecord, theme: number | null): Promise<Backup> {
    const doc = record.toDoc()
    const registro = toHex(record.toBytes())
    // fora do XInput os passos não são lidos; uma lista vazia mandaria apagar as macros ao restaurar
    if (doc.gamepad_mode !== XINPUT_MODE) return { formato: 'ultimate2-backup-1', tema: theme, registro, macros: null }
    const macros: BackupMacro[] = []
    for (const slot of [0, 1, 2] as const) {
      macros.push(...(await this.readProfileMacros(doc, slot)).map((m) => ({ slot, ...m })))
    }
    return { formato: 'ultimate2-backup-1', tema: theme, registro, macros }
  }

  // Regrava os campos conhecidos do backup sobre o que está no controle (o CRC é recalculado) e depois
  // as macros, pelo mesmo caminho seguro de sempre. A seção de macros do registro não é copiada direto.
  restore(base: ConfigRecord, backup: Backup): Promise<{ record: ConfigRecord; theme: number | null }> {
    return this.exclusive(() => this.restoreNow(base, backup))
  }

  private async restoreNow(base: ConfigRecord, backup: Backup): Promise<{ record: ConfigRecord; theme: number | null }> {
    const wanted = ConfigRecord.fromBytes(fromHex(backup.registro)).toDoc()
    const current = base.toDoc()
    for (const slot of [0, 1, 2] as const) wanted.slots[slot] = { ...keepErased(wanted.slots[slot], current.slots[slot]), macros: current.slots[slot].macros }
    wanted.gamepad_mode = current.gamepad_mode
    const { next, changed } = base.withChanges(wanted)
    const doc = next.toDoc()
    const saved = doc.gamepad_mode === XINPUT_MODE ? (backup.macros ?? []).filter((m) => doc.slots[m.slot]?.flag === 'enabled') : []
    const sets: MacroSet[] = ([0, 1, 2] as const).filter((slot) => doc.slots[slot].flag === 'enabled')
      .map((slot) => ({ slot, macros: saved.filter((m) => m.slot === slot) }))
    this.checkMacros(doc, sets)

    let record = changed.length ? await this.writeVerified(next, base) : base
    if (backup.macros && doc.gamepad_mode === XINPUT_MODE) record = await this.replaceMacros(record, sets)
    // tema que este app não conhece não dá para gravar: fica o do controle
    const theme = backup.tema !== null && backup.tema in THEMES ? await this.setThemeNow(backup.tema) : await this.link.getTheme()
    return { record, theme }
  }

  // confere todas antes de gravar: uma macro ruim não pode deixar a gravação pela metade
  private checkMacros(doc: ConfigDoc, sets: readonly MacroSet[]): void {
    const clean = structuredClone(doc)
    for (const { macros } of clean.slots) for (const m of macros.records) m.max_steps = 0
    sets.flatMap(({ slot, macros }) => macros.map((m) => ({ ...m, slot }))).reduce((d, m) => planMacro(d, m).next, clean)
  }

  private async replaceMacros(base: ConfigRecord, sets: readonly MacroSet[]): Promise<ConfigRecord> {
    let record = base
    for (const { slot, macros } of sets) {
      // apaga primeiro o que sobra ou muda de botão, senão duas macros disputariam o mesmo botão no meio do caminho
      for (const [index, m] of base.toDoc().slots[slot].macros.records.entries()) {
        const keep = macros.some((x) => x.index === index && x.trigger === triggerName(m))
        if (isPresent(m) && !keep) record = await this.saveMacroNow(record, emptyMacro(slot, index))
      }
      for (const m of macros) record = await this.saveMacroNow(record, { ...m, slot })
    }
    return record
  }
}
