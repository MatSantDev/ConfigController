// Leitura ao vivo pelo receptor no modo DInput. Só escuta: nada é enviado ao controle.
import { VID } from '../domain/packet'
import { parseDinput } from '../input/dinput'

export type DinputState = NonNullable<ReturnType<typeof parseDinput>>

// devolve a função que fecha, ou null se a pessoa cancelou o seletor
export async function openDinput(hid: HID, onState: (s: DinputState) => void, onLost: () => void = () => {}): Promise<(() => Promise<void>) | null> {
  const [device] = await hid.requestDevice({ filters: [{ vendorId: VID, productId: 0x6012 }] })
  if (!device) return null
  if (!device.opened) await device.open()
  const listen = (e: HIDInputReportEvent) => {
    const report = new Uint8Array(1 + e.data.byteLength)
    report[0] = e.reportId
    report.set(new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength), 1)
    const state = parseDinput(report)
    if (state) onState(state)
  }
  const lost = (e: HIDConnectionEvent) => { if (e.device === device) onLost() }
  device.addEventListener('inputreport', listen)
  hid.addEventListener('disconnect', lost)
  return async () => {
    hid.removeEventListener('disconnect', lost)
    device.removeEventListener('inputreport', listen)
    await device.close()
  }
}
