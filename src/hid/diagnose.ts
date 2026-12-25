export interface HidLike {
  productId: number
  productName: string
  collections: readonly {
    usagePage?: number
    usage?: number
    inputReports?: readonly { reportId?: number }[]
    outputReports?: readonly { reportId?: number }[]
  }[]
}

export type Veredito = 'ok' | 'receptor' | 'sem-canal' | 'nenhum'

const CONFIG_PAGES = [0xff7a, 0xffa0]
export const DONGLE_PID = 0x6013

const hex = (n: number | undefined, width: number) => `0x${(n ?? 0).toString(16).padStart(width, '0')}`
const ids = (reports: readonly { reportId?: number }[] = []) => reports.map((r) => hex(r.reportId, 2)).join(' ') || '-'

export function diagnose(devices: readonly HidLike[]): { veredito: Veredito; relatorio: string } {
  const relatorio = devices
    .flatMap((d) =>
      d.collections.map(
        (c) =>
          `2dc8:${d.productId.toString(16).padStart(4, '0')} "${d.productName}" | página ${hex(c.usagePage, 4)} uso ${hex(c.usage, 4)} | entrada ${ids(c.inputReports)} | saída ${ids(c.outputReports)}`,
      ),
    )
    .join('\n')

  const comCanal = devices.filter((d) => d.collections.some((c) => CONFIG_PAGES.includes(c.usagePage ?? 0)))
  let veredito: Veredito = 'sem-canal'
  if (devices.length === 0) veredito = 'nenhum'
  else if (comCanal.some((d) => d.productId !== DONGLE_PID)) veredito = 'ok'
  else if (comCanal.length > 0) veredito = 'receptor'

  return { veredito, relatorio }
}
