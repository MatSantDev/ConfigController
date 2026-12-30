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

  function controllerPaths() {
    const devices = JSON.parse(run(cli, ['--dev-gaming'])).flatMap((group) => group.devices)
    const paths = devices
      .filter((d) => d.present && VENDOR.test(d.deviceInstancePath))
      .flatMap((d) => [d.deviceInstancePath, d.xusbDeviceInstancePath, d.baseContainerDeviceInstancePath])
    return [...new Set(paths.filter(Boolean))]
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
      if (state.cloak) run('reg', ['add', RUN_ONCE, '/v', NAME, '/t', 'REG_SZ', '/d', `"${cli}" --cloak-off`, '/f'])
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
      if (cloak) {
        try {
          run('reg', ['delete', RUN_ONCE, '/v', NAME, '/f'])
        } catch {
          // o Windows já apagou a entrada no login
        }
      }
      rmSync(stateFile)
    },
  }
}
