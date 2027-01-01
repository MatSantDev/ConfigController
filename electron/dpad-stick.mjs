// Liga e desliga a ponte do controle virtual (bridge/Bridge.cs), guarda a escolha e esconde o controle real só
// enquanto o virtual existe.
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { cleanKeys, cleanMacros, cleanTurbo, extrasLine, keysLine } from './bridge-extras.mjs'

const BLOCKED_MS = 3_000
const BLOCKED_TIMES = 3
const CLOSE_MS = 3_000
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
  if (patch?.mode === 'xbox' || patch?.mode === 'keys') out.mode = patch.mode
  const map = cleanKeys(patch?.keys)
  if (map) out.keys = map
  return out
}

export function createDpadStick({ file, hidhide, spawn, bridge, cli, appExe, vigem, onChange = () => {}, onIgnored = () => {}, onReconnect = () => {}, now = Date.now }) {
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
  // teclado e mouse pausado pelo atalho no controle
  let paused = false
  // a ponte antiga que ainda está saindo numa troca de modo, e se houve uma troca
  let leaving = null
  let switched = false

  const settings = () => override ?? base
  const asKeys = () => settings().mode === 'keys'
  const save = () => writeFileSync(file, JSON.stringify({ on, ...base }))
  function send() {
    const { dpad, lx, ly, rx, ry } = settings()
    const map = asKeys() ? `${keysLine(settings().keys)}\n` : ''
    child?.stdin.write(`ajuste ${dpad ? 1 : 0} ${lx} ${ly} ${rx} ${ry}\n${extrasLine(settings())}\n${map}`)
  }

  const state = () => ({ on, status, missing, settings: settings(), ...(override ? { fromGame: true } : {}), ...(message ? { message } : {}), ...(second && status === 'active' ? { reconnect: true } : {}), ...(paused && child ? { paused: true } : {}) })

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
      // a troca de modo pode acontecer com o jogo aberto e a tela fechada
      if (second && switched) onReconnect()
      switched = false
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
    } else if (line === 'pausado' || line === 'retomado') {
      paused = line === 'pausado'
      onChange(state())
    } else if (line.startsWith('erro ')) message = line.slice(5)
  }

  function connect() {
    drops = 0
    paused = false
    second = false
    // teclado e mouse não cria o virtual, então não precisa do ViGEmBus
    missing = [...(asKeys() || vigem() ? [] : ['vigem']), ...(hidhide.installed() ? [] : ['hidhide'])]
    if (missing.length) return update('missing')
    try {
      if (hidhide.inverted()) return update('error', 'O HidHide está com a lista de programas invertida. Desligue essa opção nele.')
      hidhide.allow(bridge)
      hidhide.allow(appExe)
    } catch (error) {
      return update('error', error.message)
    }
    const own = spawn(bridge, asKeys() ? [cli, 'teclas'] : [cli], { windowsHide: true })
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
    leaving = null
    end()
    missing = []
    if (show()) update('off')
  }

  // a ponte nasce num modo só. A antiga esquece o que desfazer: terminando depois da nova, mostraria o controle
  // A nova só nasce quando a antiga sai: até lá o virtual dela existe e pode ser tomado pelo controle real
  function restart() {
    if (!show()) return end()
    switched = true
    const old = child
    if (!old) return connect()
    old.stdin.write('limpo\n')
    end()
    update('waiting')
    leaving = old
    const go = () => {
      if (leaving !== old) return
      leaving = null
      connect()
    }
    old.once('close', go)
    setTimeout(go, CLOSE_MS).unref?.()
  }

  // muda os ajustes e leva à ponte, trocando-a se o modo mudou
  function apply(change) {
    const before = asKeys()
    change()
    // com uma troca já esperando, a ponte nova nasce com os ajustes de agora
    if (on && asKeys() !== before && !leaving) restart()
    else send()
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
      apply(() => {
        if (override) override = clean(patch, override)
        else {
          base = clean(patch, base)
          save()
        }
      })
      return state()
    },
    game(virtual) {
      if (!virtual && !override) return
      // perfil sem modo é de controle: não herda o teclado e mouse
      apply(() => { override = virtual ? clean(base.mode === 'keys' ? { mode: 'xbox', ...virtual } : virtual, base) : null })
      // ligar sozinho exigiria religar o controle no meio do jogo
      if (override && !on && !ignored) {
        ignored = true
        onIgnored()
      }
      onChange(state())
    },
    axes: () => (status === 'active' ? axes : null),
  }
}
