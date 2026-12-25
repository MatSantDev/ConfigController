import { describe, expect, it } from 'vitest'
import { describeChange } from './change-text'

describe('describeChange', () => {
  it.each([
    ['slots/0/sixaxis/flag', 'disabled', 'enabled', 'Perfil 1 · Giroscópio', 'Desligado', 'Ligado'],
    ['slots/0/mapping/P3', 'None', 'A+B', 'Perfil 1 · Botão L4', 'Desativado', 'A + B'],
    ['slots/1/sticks/left_start', '17', '30', 'Perfil 2 · Analógico esquerdo, zona morta', '17', '30'],
    ['slots/0/special/features', '', 'invert_LS_Y,swap_sticks', 'Perfil 1 · Opções extras', 'nenhuma', 'Inverter LS Y, Trocar analógicos'],
    ['slots/0/rumble/right', '1', '0.5', 'Perfil 1 · Vibração, motor direito', '100%', '50%'],
    ['slots/2/sixaxis/keys_map', '0x00000000', '0x00008000', 'Perfil 3 · Giroscópio, botão de ativação', 'nenhum', 'RT'],
    ['slots/0/led_single/colors/2', '#7e3200', '#ffffff', 'Perfil 1 · Luzes, cor fixa, LED 3', '#7e3200', '#ffffff'],
  ])('%s', (path, before, after, what, from, to) => {
    expect(describeChange(path, before, after)).toEqual({ what, before: from, after: to })
  })

  it('caminho desconhecido fica como está', () => {
    expect(describeChange('gamepad_mode', '3', '0')).toEqual({ what: 'gamepad_mode', before: '3', after: '0' })
  })
})
