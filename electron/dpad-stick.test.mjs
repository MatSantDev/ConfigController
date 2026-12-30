// @vitest-environment node
import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { createDpadStick } from './dpad-stick.mjs'

const UNDO = ['--dev-unhide "HID\\X"', '--cloak-off']

function setup({ saved, installed = true, vigem = true, inverted = false, hideFails = false } = {}) {
  const clock = { now: 0 }
  const file = join(mkdtempSync(join(tmpdir(), 'dpad-')), 'direcional.json')
  if (saved !== undefined) writeFileSync(file, JSON.stringify(saved))
  const calls = []
  const children = []
  const hidhide = {
    installed: () => installed,
    inverted: () => inverted,
    allow: (exe) => calls.push(`allow ${exe}`),
    hide: () => {
      if (hideFails) throw new Error('O HidHide não achou o controle.')
      calls.push('hide')
      return UNDO
    },
    show: () => calls.push('show'),
  }
  const spawn = (exe, args) => {
    const child = new EventEmitter()
    child.args = [exe, ...args]
    child.stdin = new PassThrough()
    child.stdout = new PassThrough()
    child.sent = ''
    child.stdin.on('data', (data) => { child.sent += data })
    children.push(child)
    return child
  }
  const dpad = createDpadStick({ file, hidhide, spawn, bridge: 'bridge.exe', cli: 'cli.exe', appExe: 'app.exe', vigem: () => vigem, now: () => clock.now })
  const say = async (line) => {
    children.at(-1).stdout.write(`${line}\r\n`)
    await new Promise((resolve) => setImmediate(resolve))
  }
  return { dpad, clock, calls, children, say, file, saved: () => JSON.parse(readFileSync(file, 'utf8')) }
}

it('vem desligado e não liga a ponte, mas desfaz o que sobrou de antes', () => {
  const { dpad, calls, children } = setup()
  dpad.start()
  expect(dpad.state()).toEqual({ on: false, status: 'off', missing: [] })
  expect(calls).toEqual(['show'])
  expect(children).toHaveLength(0)
})

it('ligado, libera o app e a ponte, e só esconde quando o controle virtual existe', async () => {
  const { dpad, calls, children, say, saved } = setup()
  expect(dpad.set(true).status).toBe('waiting')
  expect(saved()).toEqual({ on: true })
  expect(children[0].args).toEqual(['bridge.exe', 'cli.exe'])
  expect(calls).toEqual(['show', 'allow bridge.exe', 'allow app.exe'])
  await say('esperando')
  expect(calls).not.toContain('hide')
  await say('ligado')
  expect(dpad.state().status).toBe('active')
  expect(calls).toContain('hide')
  expect(children[0].sent).toBe(`limpo\nlimpo\ndesfaz ${UNDO[0]}\ndesfaz ${UNDO[1]}\n`)
})

it('controle desligado: espera e não deixa nada escondido', async () => {
  const { dpad, calls, say, children } = setup()
  dpad.set(true)
  await say('ligado')
  calls.length = 0
  await say('esperando')
  expect(dpad.state().status).toBe('waiting')
  expect(calls).toEqual(['show'])
  expect(children[0].sent.endsWith('limpo\n')).toBe(true)
})

it('desligar encerra a ponte, mostra o controle e ignora linha atrasada', async () => {
  const { dpad, calls, children, say } = setup()
  dpad.set(true)
  calls.length = 0
  expect(dpad.set(false).status).toBe('off')
  expect(children[0].stdin.writableEnded).toBe(true)
  expect(calls).toEqual(['show'])
  await say('ligado')
  expect(calls).toEqual(['show'])
  expect(dpad.state().status).toBe('off')
})

it('a ponte que cai devolve o controle e mostra o erro', async () => {
  const { dpad, calls, children, say } = setup()
  dpad.set(true)
  await say('ligado')
  await say('erro sem acesso ao ViGEmBus')
  calls.length = 0
  children[0].emit('close', 1)
  expect(dpad.state()).toMatchObject({ on: true, status: 'error', message: 'sem acesso ao ViGEmBus' })
  expect(calls).toEqual(['show'])
})

it('não achar o controle para esconder desliga a ponte, para o jogo não ver dois', async () => {
  const { dpad, children, say } = setup({ hideFails: true })
  dpad.set(true)
  await say('ligado')
  expect(children[0].stdin.writableEnded).toBe(true)
  expect(dpad.state()).toMatchObject({ status: 'error', message: 'O HidHide não achou o controle.' })
})

it('diz quais drivers faltam e não liga nada', () => {
  const { dpad, children } = setup({ installed: false, vigem: false })
  expect(dpad.set(true)).toMatchObject({ on: true, status: 'missing', missing: ['vigem', 'hidhide'] })
  expect(children).toHaveLength(0)
})

it('com o HidHide no modo invertido não liga', () => {
  const { dpad, children } = setup({ inverted: true })
  expect(dpad.set(true).status).toBe('error')
  expect(children).toHaveLength(0)
})

it('a escolha volta a valer ao abrir, e sair não a apaga', () => {
  const { dpad, children, saved } = setup({ saved: { on: true } })
  dpad.start()
  expect(children).toHaveLength(1)
  dpad.stop()
  expect(children[0].stdin.writableEnded).toBe(true)
  expect(saved()).toEqual({ on: true })
})

it('controle que some logo depois de escondido, várias vezes: o HidHide barra a ponte', async () => {
  const { dpad, children, clock, say } = setup()
  dpad.set(true)
  for (let i = 0; i < 3; i++) {
    await say('ligado')
    clock.now += 100
    await say('esperando')
  }
  expect(children[0].stdin.writableEnded).toBe(true)
  expect(dpad.state().status).toBe('error')
  expect(dpad.state().message).toContain('HidHide')
})

it('desligar o controle depois de um tempo de uso não conta como bloqueio', async () => {
  const { dpad, clock, say } = setup()
  dpad.set(true)
  for (let i = 0; i < 5; i++) {
    await say('ligado')
    clock.now += 60_000
    await say('esperando')
  }
  expect(dpad.state().status).toBe('waiting')
})
