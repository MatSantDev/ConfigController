// Leitura só da bateria, usada pela bandeja com a janela fechada.
import { ControllerLink, type LinkOpts } from '../application/link'
import type { InputDrain, ReportChannel } from '../application/ports'
import { DONGLE_PID } from '../hid/diagnose'
import { GamepadDrain } from './gamepad-drain'
import { WebHidTransport, isConfigInterface } from './webhid'

const TRIES = 3

export async function batteryOf(channel: ReportChannel, drain: InputDrain, opts: Partial<LinkOpts> = {}): Promise<number | null> {
  drain.start()
  try {
    await channel.open()
    const link = new ControllerLink(channel, opts)
    // o primeiro pedido pode chegar antes de o controle começar a atender
    for (let i = 0; i < TRIES; i++) {
      const level = await link.battery()
      if (level !== null) return level
    }
    return null
  } finally {
    await channel.close().catch(() => {})
    drain.stop()
  }
}

export async function readBattery(nav: Navigator = navigator): Promise<number | null> {
  const device = (await nav.hid?.getDevices?.())?.find((d) => isConfigInterface(d) && d.productId !== DONGLE_PID)
  if (!device) return null
  return batteryOf(new WebHidTransport(device), new GamepadDrain(() => nav.getGamepads())).catch(() => null)
}
