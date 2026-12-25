// Porta do ultimate2/device.py em cima de um ReportChannel: info, tema de LED, leitura e escrita do
// registro em pedaços de 45 bytes com retry e commit na flash.
import { MACRO_AREA, MACRO_CHUNK } from '../domain/macros'
import { ANSWER_PAD, ANSWER_VERSION, QUERY_PAD, QUERY_VERSION, CMD_MACRO_ERASE, CMD_MACRO_READ, CMD_MACRO_WRITE, CFG_SIZE, CHUNK, CMD_COMMIT, CMD_GET_THEME, CMD_INFO, CMD_READ, CMD_REPORT, CMD_SET_THEME, CMD_WRITE, COMMIT_KEY, buildRequest, parseInfo, parseReply } from '../domain/packet'
import type { ControllerInfo, Reply, RequestOpts } from '../domain/packet'
import type { ReportChannel } from './ports'

// quantas vezes o app tenta cada pedaço
export const RETRIES = 30

// controle mudo: no Linux é quase sempre o joystick sem ninguém drenando (ver drain.ts)
export class NoAnswerError extends Error {
  name = 'NoAnswerError'
}

export interface LinkOpts {
  timeoutMs: number
  commitTimeoutMs: number
  // pausa antes do commit, o time.sleep(0.1) do Python
  settleMs: number
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export class ControllerLink {
  readonly opts: LinkOpts
  private readonly t: ReportChannel

  constructor(t: ReportChannel, opts: Partial<LinkOpts> = {}) {
    this.t = t
    this.opts = { timeoutMs: 500, commitTimeoutMs: 3000, settleMs: 100, ...opts }
  }

  private query(packet: Uint8Array, prefix: number[], timeout: number): Promise<Uint8Array | null> {
    return this.waitFor(packet, (r) => prefix.every((b, i) => r[i] === b), timeout)
  }

  // o pad costuma responder na hora; o prazo curto evita travar quando ninguém responde
  async edition(): Promise<number | null> {
    const r = await this.query(QUERY_VERSION, ANSWER_VERSION, Math.min(250, this.opts.timeoutMs))
    return r ? (r[6] as number) : null
  }

  async battery(): Promise<number | null> {
    const r = await this.query(QUERY_PAD, ANSWER_PAD, Math.min(250, this.opts.timeoutMs))
    return r && r[18]! <= 100 ? (r[18] as number) : null
  }

  // perfil ativo: só o cabeçalho do registro
  async currentSlot(): Promise<number | null> {
    const r = await this.call(CMD_READ, { total: 20, offset: 0, length: 20 })
    // resposta atrasada daqui não pode cair no meio de uma leitura do registro, que usa o mesmo comando
    if (!r) await sleep(this.opts.timeoutMs)
    return r && r.length >= 20 ? r.data[18]! | (r.data[19]! << 8) : null
  }

  // manda o pedido e espera o report q responde o mesmo cmd; o resto é ignorado, igual o recv()
  private exchange(cmd: number, req: RequestOpts, timeout = this.opts.timeoutMs, packet = buildRequest(cmd, req)): Promise<Uint8Array | null> {
    return this.waitFor(packet, (r) => parseReply(r, cmd) !== null, timeout)
  }

  private waitFor(packet: Uint8Array, matches: (r: Uint8Array) => boolean, timeout: number): Promise<Uint8Array | null> {
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer)
        off()
      }
      const off = this.t.onReport((r) => {
        if (matches(r)) {
          finish()
          resolve(r)
        }
      })
      const timer = setTimeout(() => {
        finish()
        resolve(null)
      }, timeout)
      this.t.send(packet).catch((e: unknown) => {
        finish()
        reject(e)
      })
    })
  }

  private async call(cmd: number, req: RequestOpts = {}, timeout?: number): Promise<Reply | null> {
    const r = await this.exchange(cmd, req, timeout)
    return r && parseReply(r, cmd)
  }

  async info(): Promise<ControllerInfo | null> {
    const r = await this.exchange(CMD_INFO, { withCrc: false })
    return r && parseInfo(r)
  }

  // liga/desliga os input reports em volta da escrita, como o app
  async report(on: boolean): Promise<void> {
    await this.call(CMD_REPORT, { sub: on ? 1 : 0, withCrc: false })
  }

  async getTheme(): Promise<number | null> {
    const r = await this.call(CMD_GET_THEME)
    return r?.length ? (r.data[0] as number) : null
  }

  async setTheme(theme: number): Promise<void> {
    if (!(await this.call(CMD_SET_THEME, { sub: theme }))) throw new NoAnswerError('o controle não confirmou o tema de LED')
  }

  // Repete cada pedaço até o controle aceitar. step devolve quantos bytes andaram, ou null sem resposta.
  private async transfer(size: number, failure: string, step: (off: number) => Promise<number | null>): Promise<void> {
    let off = 0
    let tries = 0
    while (off < size) {
      const n = await step(off)
      if (!n) {
        if (++tries >= RETRIES) throw new NoAnswerError(`${failure} no offset ${off}`)
        continue
      }
      // a resposta da tentativa anterior ainda pode chegar e seria tomada pela do próximo pedaço
      if (tries) await sleep(this.opts.timeoutMs)
      tries = 0
      off += n
    }
  }

  private async read(size: number, chunk: number, failure: string, request: (off: number, length: number) => Promise<Reply | null>): Promise<Uint8Array> {
    const buf = new Uint8Array(size)
    await this.transfer(size, failure, async (off) => {
      const r = await request(off, Math.min(chunk, size - off))
      if (!r?.length) return null
      const data = r.data.subarray(0, size - off)
      buf.set(data, off)
      return data.length
    })
    return buf
  }

  // desliga os reports durante a escrita e religa sempre, pra não largar o controle sem report
  private async quietly(write: () => Promise<void>): Promise<void> {
    await this.report(false)
    try {
      await write()
      await this.commit()
    } finally {
      await this.report(true)
    }
  }

  private async commit(): Promise<void> {
    await sleep(this.opts.settleMs)
    const ok = await this.call(CMD_COMMIT, { sub: COMMIT_KEY, withCrc: false }, this.opts.commitTimeoutMs)
    if (!ok) throw new NoAnswerError('o controle não confirmou a gravação')
  }

  readConfig(): Promise<Uint8Array> {
    return this.read(CFG_SIZE, CHUNK, 'leitura falhou', (offset, length) => this.call(CMD_READ, { total: CFG_SIZE, offset, length }))
  }

  // Escreve o registro inteiro e manda o commit pra flash.
  async writeConfig(data: Uint8Array): Promise<void> {
    if (data.length !== CFG_SIZE) throw new Error(`o registro tem que ter ${CFG_SIZE} bytes, veio ${data.length}`)
    await this.quietly(() => this.transfer(CFG_SIZE, 'escrita falhou', async (offset) =>
      (await this.call(CMD_WRITE, { data: data.subarray(offset, offset + CHUNK), total: CFG_SIZE, offset }))?.length ?? null))
  }

  readMacro(mode: number, slot: number, index: number, size: number): Promise<Uint8Array> {
    return this.read(size, MACRO_CHUNK, 'não deu para ler a macro', (off, length) =>
      this.call(CMD_MACRO_READ, { sub: (mode << 8) | slot, total: size, offset: index * MACRO_AREA + off, length }))
  }

  // apaga os 4 KB da macro, grava em pedaços de 32 bytes (completados com 0xFF) e salva
  async writeMacro(mode: number, slot: number, index: number, steps: Uint8Array): Promise<void> {
    const sub = (mode << 8) | slot
    const base = index * MACRO_AREA
    const data = new Uint8Array(Math.ceil(steps.length / MACRO_CHUNK) * MACRO_CHUNK).fill(0xff)
    data.set(steps)
    await this.quietly(async () => {
      // no apagar, o tamanho da área ocupa o lugar de len e crc
      const erase = buildRequest(CMD_MACRO_ERASE, { sub, offset: base, withCrc: false })
      new DataView(erase.buffer).setUint32(6, MACRO_AREA, true)
      if (!(await this.exchange(CMD_MACRO_ERASE, {}, this.opts.commitTimeoutMs, erase))) {
        throw new NoAnswerError('o controle não confirmou que apagou a macro')
      }
      await this.transfer(data.length, 'falha ao gravar a macro', async (off) =>
        (await this.call(CMD_MACRO_WRITE, { sub, data: data.subarray(off, off + MACRO_CHUNK), total: base + data.length, offset: base + off }))?.length ?? null)
    })
  }
}
