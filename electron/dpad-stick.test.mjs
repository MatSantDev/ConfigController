// @vitest-environment node
import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { createDpadStick } from './dpad-stick.mjs'

const ZERO = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }
const UNDO = ['--dev-unhide "HID\\X"', '--cloak-off']

function setup({ saved, installed = true, vigem = true, inverted = false, hideFails = false, onIgnored, onReconnect } = {}) {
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
  const dpad = createDpadStick({ file, hidhide, spawn, bridge: 'bridge.exe', cli: 'cli.exe', appExe: 'app.exe', vigem: () => vigem, onIgnored, onReconnect, now: () => clock.now })
  const say = async (line) => {
    children.at(-1).stdout.write(`${line}\r\n`)
    await new Promise((resolve) => setImmediate(resolve))
  }
  return { dpad, clock, calls, children, say, file, saved: () => JSON.parse(readFileSync(file, 'utf8')) }
}

it('vem desligado e não liga a ponte, mas desfaz o que sobrou de antes', () => {
  const { dpad, calls, children } = setup()
  dpad.start()
  expect(dpad.state()).toEqual({ on: false, status: 'off', missing: [], settings: ZERO })
  expect(calls).toEqual(['show'])
  expect(children).toHaveLength(0)
})

it('ligado, libera o app e a ponte, e só esconde quando o controle virtual existe', async () => {
  const { dpad, calls, children, say, saved } = setup()
  expect(dpad.set(true).status).toBe('waiting')
  expect(saved()).toEqual({ on: true, ...ZERO })
  expect(children[0].args).toEqual(['bridge.exe', 'cli.exe'])
  expect(calls).toEqual(['show', 'allow bridge.exe', 'allow app.exe'])
  await say('esperando')
  expect(calls).not.toContain('hide')
  await say('ligado')
  expect(dpad.state().status).toBe('active')
  expect(calls).toContain('hide')
  expect(children[0].sent).toBe(`ajuste 1 0 0 0 0\nextras - -\nlimpo\nlimpo\ndesfaz ${UNDO[0]}\ndesfaz ${UNDO[1]}\n`)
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

it('controle desligado depois de um tempo continua escondido, para voltar já escondido', async () => {
  const { dpad, calls, children, clock, say } = setup()
  dpad.set(true)
  await say('ligado')
  clock.now += 60_000
  calls.length = 0
  const before = children[0].sent
  await say('esperando')
  expect(dpad.state().status).toBe('waiting')
  expect(calls).toEqual([])
  // a ponte continua sabendo desfazer
  expect(children[0].sent).toBe(before)
})

it('virtual atrás do real: pede para religar o controle, e o aviso some depois', async () => {
  const { dpad, clock, say } = setup()
  dpad.set(true)
  await say('ligado religar')
  expect(dpad.state()).toMatchObject({ status: 'active', reconnect: true })
  clock.now += 60_000
  await say('esperando')
  await say('ligado')
  expect(dpad.state().status).toBe('active')
  expect(dpad.state().reconnect).toBeUndefined()
})

const last = (child) => child.sent.trim().split('\n').filter((line) => line.startsWith('ajuste')).at(-1)

it('mudar um ajuste vale na hora, fica guardado e não reconecta', () => {
  const { dpad, children, saved } = setup()
  dpad.set(true)
  expect(dpad.tune({ ly: 15 }).settings).toEqual({ ...ZERO, ly: 15 })
  expect(last(children[0])).toBe('ajuste 1 0 15 0 0')
  expect(saved()).toEqual({ on: true, ...ZERO, ly: 15 })
  expect(children).toHaveLength(1)
})

it('arquivo antigo ou com valor estranho não quebra', () => {
  expect(setup({ saved: { on: true } }).dpad.state().settings).toEqual(ZERO)
  expect(setup({ saved: { on: true, ly: 900, lx: -3, rx: 'x', ry: 7.6, dpad: 'não' } }).dpad.state().settings).toEqual({ ...ZERO, ly: 50, ry: 8 })
})

it('os ajustes do jogo valem por cima e somem ao fechar, sem gravar no disco', () => {
  const { dpad, children, saved } = setup()
  dpad.set(true)
  dpad.tune({ ly: 10 })
  dpad.game({ ...ZERO, dpad: false, lx: 20 })
  expect(dpad.state()).toMatchObject({ fromGame: true, settings: { dpad: false, lx: 20, ly: 0 } })
  expect(last(children[0])).toBe('ajuste 0 20 0 0 0')
  // mexer durante o jogo mexe só no do jogo
  dpad.tune({ rx: 5 })
  expect(saved().rx).toBe(0)
  dpad.game(null)
  expect(dpad.state().settings).toEqual({ ...ZERO, ly: 10 })
  expect(dpad.state().fromGame).toBeUndefined()
  expect(last(children[0])).toBe('ajuste 1 0 10 0 0')
})

it('perfil que pede ajuste com a chave desligada: avisa uma vez e não liga', () => {
  const onIgnored = vi.fn()
  const { dpad, children } = setup({ onIgnored })
  dpad.game({ ...ZERO, ly: 10 })
  dpad.game(null)
  dpad.game({ ...ZERO, ly: 10 })
  expect(onIgnored).toHaveBeenCalledTimes(1)
  expect(dpad.state().on).toBe(false)
  expect(children).toHaveLength(0)
})

it('guarda a posição do controle real que a ponte informa', async () => {
  const { dpad, say } = setup()
  dpad.set(true)
  expect(dpad.axes()).toBeNull()
  await say('ligado')
  await say('eixos 100 -200 0 5 1')
  expect(dpad.axes()).toEqual([100, -200, 0, 5, 1])
  expect(dpad.state().status).toBe('active')
})

it('manda turbo e macros para a ponte, guarda e deixa o perfil do jogo trocar', async () => {
  const turbo = [{ button: 'A', hz: 10 }]
  const { dpad, children, say, saved } = setup({ saved: { on: true, ...ZERO } })
  dpad.start()
  await say('ligado')
  dpad.tune({ turbo })
  expect(saved()).toEqual({ on: true, ...ZERO, turbo })
  expect(children[0].sent).toContain('extras 4096:10 -\n')
  dpad.tune({ turbo: [{ button: 'A', hz: 0 }] })
  expect(dpad.state().settings.turbo).toEqual(turbo)
  dpad.game({ ...ZERO, turbo: [] })
  expect(dpad.state().settings.turbo).toEqual([])
  expect(children[0].sent.endsWith('extras - -\n')).toBe(true)
  dpad.game(null)
  expect(dpad.state().settings.turbo).toEqual(turbo)
})

const keys = { speed: 5, left: 'wasd', right: 'mouse', buttons: { A: 'Space' } }

it('trocar para teclado e mouse reinicia a ponte nesse modo, sem a antiga desfazer o esconder', async () => {
  const { dpad, children, say } = setup()
  dpad.set(true)
  await say('ligado')
  dpad.tune({ mode: 'keys', keys })
  // a nova só nasce depois de a antiga sair: o virtual dela não pode ser tomado pelo controle real
  expect(children).toHaveLength(1)
  expect(children[0].sent.endsWith('limpo\n')).toBe(true)
  expect(children[0].stdin.writableEnded).toBe(true)
  children[0].emit('close', 0)
  expect(children).toHaveLength(2)
  expect(children[1].args).toEqual(['bridge.exe', 'cli.exe', 'teclas'])
  expect(children[1].sent).toContain('teclas 5 w m 4096:57\n')
  dpad.tune({ keys: { ...keys, speed: 7 } })
  expect(children).toHaveLength(2)
  expect(children[1].sent).toContain('teclas 7 w m 4096:57\n')
})

it('teclado e mouse não exige o ViGEmBus', () => {
  const { dpad } = setup({ vigem: false })
  expect(dpad.set(true)).toMatchObject({ status: 'missing', missing: ['vigem'] })
  expect(dpad.tune({ mode: 'keys', keys })).toMatchObject({ status: 'waiting', missing: [] })
})

it('perfil de jogo sem modo pede Xbox 360, e ao fechar volta o teclado', () => {
  const { dpad, children } = setup({ saved: { on: true, mode: 'keys', keys } })
  dpad.start()
  dpad.game({ dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 })
  children[0].emit('close', 0)
  expect(children).toHaveLength(2)
  expect(children[1].args).toEqual(['bridge.exe', 'cli.exe'])
  dpad.game(null)
  children[1].emit('close', 0)
  expect(children).toHaveLength(3)
  expect(children[2].args).toEqual(['bridge.exe', 'cli.exe', 'teclas'])
})

it('desligar enquanto a ponte antiga ainda sai não liga outra', () => {
  const { dpad, children } = setup()
  dpad.set(true)
  dpad.tune({ mode: 'keys', keys })
  dpad.set(false)
  children[0].emit('close', 0)
  expect(children).toHaveLength(1)
  expect(dpad.state().status).toBe('off')
})

it('avisa para religar quando a troca de modo deixa o virtual como jogador 2', async () => {
  const onReconnect = vi.fn()
  const { dpad, children, say } = setup({ saved: { on: true, mode: 'keys', keys }, onReconnect })
  dpad.start()
  dpad.game({ dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 })
  children[0].emit('close', 0)
  await say('ligado religar')
  expect(onReconnect).toHaveBeenCalledTimes(1)
})

it('mostra que está pausado', async () => {
  const { dpad, say } = setup({ saved: { on: true, mode: 'keys', keys } })
  dpad.start()
  await say('ligado')
  await say('pausado')
  expect(dpad.state().paused).toBe(true)
  await say('retomado')
  expect(dpad.state().paused).toBeUndefined()
})
