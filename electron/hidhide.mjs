// Esconde o controle real dos jogos pelo HidHideCLI. O que o app escondeu fica anotado num arquivo antes de
// esconder: assim dá para desfazer mesmo depois de uma queda. Só sai o que o próprio app pôs.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const VENDOR = /VID_2DC8/i
const RUN_ONCE = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce'
const NAME = 'ConfiguradorUltimate2Mostrar'

export function createHidHide({ cli, stateFile, run }) {
  const saved = () => {
    try {
      return JSON.parse(readFileSync(stateFile, 'utf8'))
    } catch {
      return null
    }
  }

  // uma entrada por comando: o RunOnce não aceita linha com mais de 260 letras
  const logins = (state) => [
    ...(state.cloak ? [[NAME, '--cloak-off']] : []),
    ...state.devices.map((path, i) => [`${NAME}${i}`, `--dev-unhide "${path}"`]),
  ]

  function controllerPaths() {
    const devices = JSON.parse(run(cli, ['--dev-gaming'])).flatMap((group) => group.devices)
    const paths = devices
      .filter((d) => d.present && VENDOR.test(d.deviceInstancePath))
      .flatMap((d) => [d.deviceInstancePath, d.xusbDeviceInstancePath, d.baseContainerDeviceInstancePath])
    // o XInput (o que os jogos leem) é outro dispositivo, que o HidHideCLI não informa: sem ele o real continua à vista
    const xinput = run('pnputil', ['/enum-devices', '/class', 'XnaComposite', '/connected']).match(/USB\\VID_2DC8\S*/gi) ?? []
    return [...new Set([...paths, ...xinput].filter(Boolean))]
  }

  return {
    installed: () => existsSync(cli),
    allow: (exe) => void run(cli, ['--app-reg', exe]),
    // no modo invertido a lista de programas passa a ser de bloqueio: esconderia de quem precisa ver
    inverted: () => run(cli, ['--inv-state']).includes('--inv-on'),

    // devolve os argumentos que desfazem, para a ponte rodar se o app cair
    hide() {
      const paths = controllerPaths()
      if (!paths.length) throw new Error('O HidHide não achou o controle.')
      const hidden = [...run(cli, ['--dev-list']).matchAll(/--dev-hide "(.*)"/g)].map((m) => m[1])
      const before = saved()
      const state = {
        devices: [...new Set([...(before?.devices ?? []), ...paths.filter((p) => !hidden.includes(p))])],
        cloak: Boolean(before?.cloak) || !run(cli, ['--cloak-state']).includes('--cloak-on'),
      }
      writeFileSync(stateFile, JSON.stringify(state))
      // se o PC desligar agora, o próximo login liga o controle de volta antes de o app abrir
      for (const [name, args] of logins(state)) run('reg', ['add', RUN_ONCE, '/v', name, '/t', 'REG_SZ', '/d', `"${cli}" ${args}`, '/f'])
      for (const path of paths) run(cli, ['--dev-hide', path])
      run(cli, ['--cloak-on'])
      return [...state.devices.map((p) => `--dev-unhide "${p}"`), ...(state.cloak ? ['--cloak-off'] : [])]
    },

    show() {
      if (!existsSync(stateFile)) return
      const state = saved()
      // anotação ilegível: desligar o esconderijo é o que garante o controle de volta
      const cloak = state ? state.cloak : true
      if (cloak) run(cli, ['--cloak-off'])
      for (const path of state?.devices ?? []) run(cli, ['--dev-unhide', path])
      for (const [name] of logins({ cloak, devices: state?.devices ?? [] })) {
        try {
          run('reg', ['delete', RUN_ONCE, '/v', name, '/f'])
        } catch {
          // o Windows já apagou a entrada no login
        }
      }
      rmSync(stateFile)
    },
  }
}
