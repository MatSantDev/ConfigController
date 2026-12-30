// @vitest-environment node
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHidHide } from './hidhide.mjs'

const HID = 'HID\\VID_2DC8&PID_310B&IG_00\\1'
const USB = 'USB\\VID_2DC8&PID_310B\\1'
const OTHER = 'HID\\VID_045E&PID_028E&IG_00\\9'
const gaming = JSON.stringify([
  { friendlyName: '8BitDo', devices: [{ present: true, deviceInstancePath: HID, xusbDeviceInstancePath: '', baseContainerDeviceInstancePath: USB }] },
  { friendlyName: 'Xbox virtual', devices: [{ present: true, deviceInstancePath: OTHER, baseContainerDeviceInstancePath: 'USB\\VID_045E\\9' }] },
])

// um HidHide de mentira que guarda o que o app manda
function fake({ hidden = [], cloak = false, devices = gaming, pnputil = '' } = {}) {
  const state = { hidden: new Set(hidden), cloak, runOnce: new Map(), apps: [] }
  const run = (file, args) => {
    const [command, value] = args
    if (file === 'reg') {
      const name = args[args.indexOf('/v') + 1]
      if (command === 'add') state.runOnce.set(name, args[args.indexOf('/d') + 1])
      else if (!state.runOnce.delete(name)) throw new Error('não existe')
    }
    else if (file === 'pnputil') return pnputil
    else if (command === '--dev-gaming') return devices
    else if (command === '--dev-list') return [...state.hidden].map((d) => `--dev-hide "${d}"\r\n`).join('')
    else if (command === '--cloak-state') return state.cloak ? '--cloak-on\r\n' : '--cloak-off\r\n'
    else if (command === '--inv-state') return '--inv-off\r\n'
    else if (command === '--dev-hide') state.hidden.add(value)
    else if (command === '--dev-unhide') state.hidden.delete(value)
    else if (command === '--cloak-on') state.cloak = true
    else if (command === '--cloak-off') state.cloak = false
    else if (command === '--app-reg') state.apps.push(value)
    return ''
  }
  const stateFile = join(mkdtempSync(join(tmpdir(), 'hh-')), 'escondido.json')
  const make = () => createHidHide({ cli: 'C:\\HidHideCLI.exe', stateFile, run })
  return { state, stateFile, make, hidhide: make() }
}

it('esconde só o 8BitDo e diz à ponte como desfazer', () => {
  const { state, hidhide } = fake()
  expect(hidhide.hide()).toEqual([`--dev-unhide "${HID}"`, `--dev-unhide "${USB}"`, '--cloak-off'])
  expect([...state.hidden]).toEqual([HID, USB])
  expect(state.cloak).toBe(true)
  // PC desligado com o controle escondido: o próximo login desliga o esconderijo
  expect([...state.runOnce.values()]).toEqual([
    '"C:\\HidHideCLI.exe" --cloak-off',
    `"C:\\HidHideCLI.exe" --dev-unhide "${HID}"`,
    `"C:\\HidHideCLI.exe" --dev-unhide "${USB}"`,
  ])
})

it('mostrar desfaz mesmo depois de o app ter sido morto', () => {
  const { state, stateFile, make, hidhide } = fake()
  hidhide.hide()
  make().show()
  expect([...state.hidden]).toEqual([])
  expect(state.cloak).toBe(false)
  expect([...state.runOnce]).toEqual([])
  expect(existsSync(stateFile)).toBe(false)
})

it('não mexe no que a pessoa já tinha escondido nem desliga o esconderijo dela', () => {
  const { state, hidhide } = fake({ hidden: ['HID\\OUTRO', USB], cloak: true })
  expect(hidhide.hide()).toEqual([`--dev-unhide "${HID}"`])
  // o esconderijo já era dela: o próximo login só tira o que o app pôs
  expect([...state.runOnce.values()]).toEqual([`"C:\\HidHideCLI.exe" --dev-unhide "${HID}"`])
  hidhide.show()
  expect([...state.hidden]).toEqual(['HID\\OUTRO', USB])
  expect(state.cloak).toBe(true)
  expect([...state.runOnce]).toEqual([])
})

it('esconder duas vezes não perde o que desfazer', () => {
  const { state, hidhide } = fake()
  hidhide.hide()
  hidhide.hide()
  hidhide.show()
  expect([...state.hidden]).toEqual([])
  expect(state.cloak).toBe(false)
})

it('sem o controle na lista, avisa e não esconde nada', () => {
  const { state, hidhide } = fake({ devices: '[]' })
  expect(() => hidhide.hide()).toThrow('controle')
  expect(state.cloak).toBe(false)
})

// visto no controle real: o HidHideCLI não diz qual é a interface XInput, e sem ela o jogo continua lendo o controle
it('esconde também a interface XInput, que o HidHideCLI não informa', () => {
  const XUSB = 'USB\\VID_2DC8&PID_310B&MI_00\\7&37d705a3&0&0000'
  const pnputil = `ID da Instância:    ${XUSB}\r\nNome da Classe:     XnaComposite\r\n\r\nID da Instância:    USB\\VID_045E&PID_028E\\01\r\n`
  const { state, hidhide } = fake({ pnputil })
  expect(hidhide.hide()).toContain(`--dev-unhide "${XUSB}"`)
  expect([...state.hidden]).toEqual([HID, USB, XUSB])
  hidhide.show()
  expect([...state.hidden]).toEqual([])
})
