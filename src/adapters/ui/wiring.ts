// Raiz de composição: liga os adapters de verdade nos casos de uso.
import { ConfigSession } from '../../application/config-session'
import type { LinkOpts } from '../../application/link'
import { GamepadDrain } from '../gamepad-drain'
import { WebHidTransport, requestDevices, isConfigInterface, webHidSupported } from '../webhid'
import type { InputDrain } from '../../application/ports'
import { DONGLE_PID, diagnose } from '../../hid/diagnose'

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
  // false quando o controle foi desligado ou tirado; sem isso, considera presente
  present?(): Promise<boolean>
}

export interface Wiring {
  supported: boolean
  // controle já autorizado e ligado, sem abrir janela de escolha; null se não houver
  openKnown(): Promise<Opened | null>
  openReal(): Promise<Opened | null>
  // tela inicial, antes de qualquer sessão: só o gamepad q o navegador já enxerga
  onInput: InputDrain['onInput']
}

export function browserWiring(nav: Navigator = navigator, opts: Partial<LinkOpts> = {}): Wiring {
  const open = (device: HIDDevice): Opened => ({
    session: new ConfigSession(new WebHidTransport(device), new GamepadDrain(() => nav.getGamepads()), opts),
    // ao desligar, o aparelho some da lista (pelo receptor, ele vira outro)
    present: async () => (await nav.hid.getDevices?.())?.includes(device) ?? true,
  })
  return {
    supported: webHidSupported(nav),
    async openKnown() {
      // só o receptor = controle desligado: não adianta tentar
      const device = (await nav.hid?.getDevices?.())?.find((d) => isConfigInterface(d) && d.productId !== DONGLE_PID)
      return device ? open(device) : null
    },
    async openReal() {
      const devices = await requestDevices(nav.hid)
      if (!devices.length) return null
      const device = devices.find(isConfigInterface)
      if (!device) throw new NoChannelError(diagnose(devices))
      return open(device)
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
