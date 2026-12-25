// Raiz de composição: liga os adapters de verdade (ou o demo) nos casos de uso.
import { ConfigSession } from '../../application/config-session'
import type { LinkOpts } from '../../application/link'
import { DemoTransport } from '../demo'
import { GamepadDrain } from '../gamepad-drain'
import { WebHidTransport, requestDevices, isConfigInterface, webHidSupported } from '../webhid'
import type { InputDrain } from '../../application/ports'
import { diagnose } from '../../hid/diagnose'

const WHY = {
  receptor: 'Só o receptor apareceu. Ligue o controle (botão Home) e conecte de novo.',
  'sem-canal': 'O dispositivo escolhido não tem um canal de configuração conhecido.',
  nenhum: 'Nenhum dispositivo foi escolhido.',
  ok: 'O canal foi encontrado, mas não abriu.',
}

export class NoChannelError extends Error {
  readonly report: string
  constructor({ veredito, relatorio }: ReturnType<typeof diagnose>) {
    super(WHY[veredito])
    this.report = relatorio
  }
}

export interface Opened {
  session: ConfigSession
  demo: boolean
}

export interface Wiring {
  supported: boolean
  openDemo(): Opened
  openReal(): Promise<Opened | null>
  // tela inicial, antes de qualquer sessão: só o gamepad q o navegador já enxerga
  onInput: InputDrain['onInput']
}

export function browserWiring(nav: Navigator = navigator, opts: Partial<LinkOpts> = {}): Wiring {
  return {
    supported: webHidSupported(nav),
    openDemo() {
      const t = new DemoTransport()
      return { session: new ConfigSession(t, t, opts), demo: true }
    },
    async openReal() {
      const devices = await requestDevices(nav.hid)
      if (!devices.length) return null
      const device = devices.find(isConfigInterface)
      if (!device) throw new NoChannelError(diagnose(devices))
      return { session: new ConfigSession(new WebHidTransport(device), new GamepadDrain(() => nav.getGamepads()), opts), demo: false }
    },
    onInput(cb) {
      const d = new GamepadDrain(() => nav.getGamepads?.() ?? [])
      const off = d.onInput(cb)
      d.start()
      return () => {
        off()
        d.stop()
      }
    },
  }
}
