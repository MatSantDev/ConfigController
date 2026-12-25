// Faz o papel da janela de escolha do navegador: qual aparelho entregar ao app.
export const VID = 0x2dc8
const DONGLE_PID = 0x6013
const CONFIG_PAGES = [0xff7a, 0xffa0]

const hasChannel = (d) => (d.collections ?? []).some((c) => CONFIG_PAGES.includes(c.usagePage))

// canal de configuração vale mais que não ser o receptor
const score = (d) => (hasChannel(d) ? 2 : 0) + (d.productId === DONGLE_PID ? 0 : 1)

export function pickDevice(devices) {
  const ours = devices.filter((d) => d.vendorId === VID)
  return ours.sort((a, b) => score(b) - score(a))[0]?.deviceId ?? ''
}
