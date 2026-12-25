import { describe, expect, it } from 'vitest'
import { diagnose, type HidLike } from './diagnose'

const device = (productId: number, usagePage: number): HidLike => ({
  productId,
  productName: 'Controle',
  collections: [{ usagePage, usage: 1, inputReports: [{ reportId: 2 }], outputReports: [{ reportId: 0x81 }] }],
})

describe('diagnose', () => {
  it('avisa quando nada foi escolhido', () => {
    expect(diagnose([]).veredito).toBe('nenhum')
  })
  it('reconhece o canal de configuração', () => {
    expect(diagnose([device(0x310b, 0xffa0)]).veredito).toBe('ok')
    expect(diagnose([device(0x310b, 0xff7a)]).veredito).toBe('ok')
  })
  it('avisa quando só o receptor aparece (controle desligado)', () => {
    expect(diagnose([device(0x6013, 0xffa0)]).veredito).toBe('receptor')
  })
  it('avisa quando o aparelho não tem canal conhecido', () => {
    expect(diagnose([device(0x310b, 0x000c)]).veredito).toBe('sem-canal')
  })
  it('escreve um relatório com os identificadores em hexadecimal', () => {
    expect(diagnose([device(0x310b, 0xffa0)]).relatorio).toBe(
      '2dc8:310b "Controle" | página 0xffa0 uso 0x0001 | entrada 0x02 | saída 0x81',
    )
  })
})
