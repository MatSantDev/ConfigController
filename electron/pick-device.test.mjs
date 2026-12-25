import { pickDevice } from './pick-device.mjs'

const dev = (deviceId, productId, usagePage, vendorId = 0x2dc8) => ({
  deviceId,
  vendorId,
  productId,
  collections: usagePage === undefined ? undefined : [{ usagePage }],
})

describe('pickDevice', () => {
  it('prefere o que tem canal de configuração', () => {
    expect(pickDevice([dev('a', 0x310b, 0x0001), dev('b', 0x310b, 0xff7a)])).toBe('b')
  })

  it('entre dois com canal, prefere o controle ao receptor', () => {
    expect(pickDevice([dev('dongle', 0x6013, 0xffa0), dev('pad', 0x6012, 0xffa0)])).toBe('pad')
  })

  it('sem coleções informadas, escolhe um 8BitDo', () => {
    expect(pickDevice([dev('x', 0x310b)])).toBe('x')
  })

  it('ignora outros fabricantes', () => {
    expect(pickDevice([dev('x', 0x028e, 0xff7a, 0x045e)])).toBe('')
  })
})
