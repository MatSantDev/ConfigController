// Liga e desliga a ponte do direcional (bridge/Bridge.cs), guarda a escolha e esconde o controle real só
// enquanto o virtual existe.
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const BLOCKED_MS = 3_000
const BLOCKED_TIMES = 3

export function createDpadStick({ file, hidhide, spawn, bridge, cli, appExe, vigem, onChange = () => {}, now = Date.now }) {
  let on = false
  try {
    on = JSON.parse(readFileSync(file, 'utf8')).on === true
  } catch {}
  let child = null
  let status = 'off'
  let missing = []
  let message
  // controle que some assim que é escondido: o HidHide está barrando a própria ponte
  let hiddenAt = 0
  let drops = 0

  const state = () => ({ on, status, missing, ...(message ? { message } : {}) })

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
    if (line === 'ligado') {
      try {
        const undo = hidhide.hide()
        child.stdin.write(['limpo', ...undo.map((args) => `desfaz ${args}`), ''].join('\n'))
        hiddenAt = now()
        update('active')
      } catch (error) {
        fail(error.message)
      }
    } else if (line === 'esperando') {
      if (status === 'active') drops = now() - hiddenAt < BLOCKED_MS ? drops + 1 : 0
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
      writeFileSync(file, JSON.stringify({ on }))
      stop()
      if (on) connect()
      return state()
    },
    stop,
  }
}
