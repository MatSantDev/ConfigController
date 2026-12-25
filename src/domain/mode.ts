// O modo aparece no PID USB que o controle apresenta. Só o que já pareceu no WebHID entra aqui.
import { VID } from './packet'

const BY_PID: [number, string][] = [[0x310b, 'Modo XInput'], [0x6012, 'Modo DInput'], [0x6013, 'Controle desligado']]

export function controllerMode(devices: readonly { vendorId: number; productId: number }[]): string | null {
  const ours = devices.filter((d) => d.vendorId === VID)
  return BY_PID.find(([pid]) => ours.some((d) => d.productId === pid))?.[1] ?? null
}
