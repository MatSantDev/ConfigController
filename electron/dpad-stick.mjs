// Liga e desliga a ponte do direcional (bridge/Bridge.cs), guarda a escolha e esconde o controle real só
// enquanto o virtual existe.
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { cleanMacros, cleanTurbo, extrasLine } from './bridge-extras.mjs'

const BLOCKED_MS = 3_000
const BLOCKED_TIMES = 3
const ZERO = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }

// só entra valor do formato certo; o resto fica como estava
function clean(patch, base) {
  const out = { ...base }
  if (typeof patch?.dpad === 'boolean') out.dpad = patch.dpad
  for (const key of ['lx', 'ly', 'rx', 'ry']) {
    if (Number.isFinite(patch?.[key])) out[key] = Math.min(50, Math.max(0, Math.round(patch[key])))
  }
  const turbo = cleanTurbo(patch?.turbo)
  if (turbo) out.turbo = turbo
  const macros = cleanMacros(patch?.macros)
  if (macros) out.macros = macros
  return out
}

export function createDpadStick({ file, hidhide, spawn, bridge, cli, appExe, vigem, onChange = () => {}, onIgnored = () => {}, now = Date.now }) {
  let on = false
  // os ajustes da pessoa e, por cima, os do perfil do jogo aberto (só na memória)
  let base = ZERO
  let override = null
  let ignored = false
  let axes = null
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    on = saved.on === true
    base = clean(saved, ZERO)
  } catch {}
  let child = null
  let status = 'off'
  let missing = []
  let message
  // controle que some assim que é escondido: o HidHide está barrando a própria ponte
  let hiddenAt = 0
  let drops = 0
  // o virtual ficou atrás do real: o jogo o trata como jogador 2 até o controle ser religado
  let second = false

  const settings = () => override ?? base
  const save = () => writeFileSync(file, JSON.stringify({ on, ...base }))
  function send() {
    const { dpad, lx, ly, rx, ry } = settings()
    child?.stdin.write(`ajuste ${dpad ? 1 : 0} ${lx} ${ly} ${rx} ${ry}\n${extrasLine(settings())}\n`)
  }

  const state = () => ({ on, status, missing, settings: settings(), ...(override ? { fromGame: true } : {}), ...(message ? { message } : {}), ...(second && status === 'active' ? { reconnect: true } : {}) })

  function update(next, text) {
    status = next
    message = text
    onChange(state())
  }

  // nunca deixa a exceção subir: o erro vira texto na tela
  function show() {
    try {
      hidhide.show()
      return true
    } catch {
      update('error', 'Não consegui mostrar o controle de novo. Abra o HidHide e desligue "Enable device hiding".')
      return false
    }
  }

  function end() {
    const old = child
    child = null
    old?.stdin.end()
  }

  function fail(text) {
    end()
    if (show()) update('error', text)
  }

  function read(line) {
    if (line.startsWith('eixos ')) {
      axes = line.slice(6).split(' ').map(Number)
      return
    }
    if (line === 'ligado' || line === 'ligado religar') {
      second = line !== 'ligado'
      try {
        const undo = hidhide.hide()
        child.stdin.write(['limpo', ...undo.map((args) => `desfaz ${args}`), ''].join('\n'))
        hiddenAt = now()
        update('active')
      } catch (error) {
        fail(error.message)
      }
    } else if (line === 'esperando') {
      if (status === 'active') {
        const quick = now() - hiddenAt < BLOCKED_MS
        drops = quick ? drops + 1 : 0
        // desligado depois de um tempo de uso: fica escondido, para voltar sem o jogo ver o real
        if (!quick) return update('waiting')
      }
      if (drops >= BLOCKED_TIMES) return fail('O HidHide está escondendo o controle também da ponte. Desliguei a função.')
      child.stdin.write('limpo\n')
      if (show()) update('waiting')
    } else if (line.startsWith('erro ')) message = line.slice(5)
  }

  function connect() {
    drops = 0
    missing = [...(vigem() ? [] : ['vigem']), ...(hidhide.installed() ? [] : ['hidhide'])]
    if (missing.length) return update('missing')
    try {
      if (hidhide.inverted()) return update('error', 'O HidHide está com a lista de programas invertida. Desligue essa opção nele.')
      hidhide.allow(bridge)
      hidhide.allow(appExe)
    } catch (error) {
      return update('error', error.message)
    }
    const own = spawn(bridge, [cli], { windowsHide: true })
    child = own
    update('waiting')
    // linhas e saída de uma ponte já dispensada não valem mais
    createInterface({ input: own.stdout }).on('line', (line) => { if (child === own) read(line) })
    own.stdin.on('error', () => {})
    send()
    const gone = (text) => { if (child === own) fail(text) }
    own.on('error', (error) => gone(error.message))
    own.on('close', () => gone(message ?? 'A ponte do controle virtual parou.'))
  }

  function stop() {
    end()
    missing = []
    if (show()) update('off')
  }

  return {
    state,
    start() {
      // sobra de uma queda: antes de tudo o controle volta
      show()
      if (on) connect()
    },
    set(next) {
      on = next === true
      save()
      stop()
      if (on) connect()
      return state()
    },
    stop,
    tune(patch) {
      // com um jogo aberto, mexer vale só até ele fechar
      if (override) override = clean(patch, override)
      else {
        base = clean(patch, base)
        save()
      }
      send()
      return state()
    },
    game(virtual) {
      if (!virtual && !override) return
      override = virtual ? clean(virtual, base) : null
      // ligar sozinho exigiria religar o controle no meio do jogo
      if (override && !on && !ignored) {
        ignored = true
        onIgnored()
      }
      send()
      onChange(state())
    },
    axes: () => (status === 'active' ? axes : null),
  }
}
