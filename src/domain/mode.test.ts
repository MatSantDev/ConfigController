import { describe, expect, it } from 'vitest'
import { controllerMode } from './mode'

const dev = (productId: number, vendorId = 0x2dc8) => ({ vendorId, productId })

describe('controllerMode', () => {
  it('reconhece XInput, DInput e controle desligado pelo PID', () => {
    expect(controllerMode([dev(0x310b)])).toBe('Modo XInput')
    expect(controllerMode([dev(0x6012)])).toBe('Modo DInput')
    expect(controllerMode([dev(0x6013)])).toBe('Controle desligado')
  })

  it('o controle ligado vale mais que o receptor', () => {
    expect(controllerMode([dev(0x6013), dev(0x310b)])).toBe('Modo XInput')
  })

  it('sem 8BitDo não diz nada', () => {
    expect(controllerMode([])).toBeNull()
    expect(controllerMode([dev(0x310b, 0x045e)])).toBeNull()
  })
})
