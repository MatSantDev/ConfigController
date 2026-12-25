import { openDinput } from './dinput'

class FakeDevice extends EventTarget {
  opened = false
  productId = 0x6012
  async open() { this.opened = true }
  async close() { this.opened = false }
  input(data: number[]) {
    const e = new Event('inputreport')
    Object.assign(e, { reportId: 1, data: new DataView(Uint8Array.from(data).buffer) })
    this.dispatchEvent(e)
  }
}

it('pede o receptor DInput, entrega os extras e fecha', async () => {
  const device = new FakeDevice()
  const requestDevice = vi.fn(async () => [device])
  const seen: string[][] = []
  const close = await openDinput(Object.assign(new EventTarget(), { requestDevice }) as unknown as HID, ({ snapshot }) => seen.push([...snapshot.active]))
  expect(requestDevice).toHaveBeenCalledWith({ filters: [{ vendorId: 0x2dc8, productId: 0x6012 }] })
  const data = new Array<number>(33).fill(0)
  data.splice(0, 5, 0x0f, 128, 128, 128, 128)
  data[9] = 0b1
  device.input(data)
  expect(seen).toEqual([['L4']])
  await close!()
  expect(device.opened).toBe(false)
})

it('cancelar o seletor não faz nada', async () => {
  expect(await openDinput({ requestDevice: async () => [] } as unknown as HID, () => {})).toBeNull()
})

it('avisa quando o receptor é tirado', async () => {
  const device = new FakeDevice()
  const hid = Object.assign(new EventTarget(), { requestDevice: async () => [device] })
  const lost = vi.fn()
  await openDinput(hid as unknown as HID, () => {}, lost)
  const unplug = (d: unknown) => hid.dispatchEvent(Object.assign(new Event('disconnect'), { device: d }))
  unplug(new FakeDevice())
  expect(lost).not.toHaveBeenCalled()
  unplug(device)
  expect(lost).toHaveBeenCalledOnce()
})
