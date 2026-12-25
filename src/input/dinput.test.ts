import { parseDinput } from './dinput'
import { captureInto, moveStep } from './recorder'
import { readSnapshot } from './snapshot'

function report(set: Record<number, number> = {}, length = 34) {
  const r = new Uint8Array(length)
  r.set([0x01, 0x0f, 128, 128, 128, 128, 0, 0])
  for (const [i, v] of Object.entries(set)) r[Number(i)] = v
  return r
}

describe('relatório DInput', () => {
  it('lê os quatro botões extras e a bateria', () => {
    const got = parseDinput(report({ 8: 0b0010_0100, 10: 0b11, 14: 0x80 | 73 }))!
    expect([...got.snapshot.active].sort()).toEqual(['L4', 'PL', 'PR', 'R4'])
    expect(got.battery).toBe(73)
  })

  it('lê botões, direcional na diagonal, gatilhos e analógicos', () => {
    const { snapshot } = parseDinput(report({ 1: 1, 2: 255, 6: 255, 8: 0b1 }))!
    expect([...snapshot.active]).toEqual(expect.arrayContaining(['A', 'Up', 'Right', 'RT', 'LStick']))
    expect(snapshot.rt).toBe(1)
    expect(snapshot.left.x).toBe(1)
  })

  it('relatório curto não tem bateria e outro tamanho é ignorado', () => {
    expect(parseDinput(report({}, 12))!.battery).toBeNull()
    expect(parseDinput(new Uint8Array(20))).toBeNull()
  })
})

describe('edição de passos', () => {
  it('move um passo sem sair da lista', () => {
    expect(moveStep([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(moveStep([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })

  it('junta o que foi apertado até soltar tudo', () => {
    const pad = (...pressed: number[]) => readSnapshot({
      mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
    } as unknown as Gamepad)
    let held = captureInto(null, pad())
    expect(held).toEqual({ sample: null, done: false })
    held = captureInto(held.sample, pad(0))
    held = captureInto(held.sample, pad(0, 1))
    held = captureInto(held.sample, pad())
    expect(held).toEqual({ sample: { buttons: ['A', 'B'], ls: [127, 127], rs: [127, 127] }, done: true })
  })
})
