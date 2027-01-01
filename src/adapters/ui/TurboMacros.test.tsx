import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Virtual } from '../../domain/virtual'
import { macroStore } from './library-store'
import { TurboMacros } from './TurboMacros'

const base: Virtual = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }
const step = { ms: 50, buttons: ['A'], ls: [127, 127] as [number, number], rs: [127, 127] as [number, number] }
const jump = { name: 'Pulo', trigger: ['LB'], mode: 'once' as const, intervalMs: 0, steps: [step] }
afterEach(() => localStorage.clear())

it('adiciona e tira um turbo', async () => {
  const tune = vi.fn()
  const view = render(<TurboMacros settings={base} tune={tune} />)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Botão do turbo' }), 'B')
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar turbo' }))
  expect(tune).toHaveBeenLastCalledWith({ turbo: [{ button: 'B', hz: 10 }] })
  view.rerender(<TurboMacros settings={{ ...base, turbo: [{ button: 'B', hz: 10 }] }} tune={tune} />)
  await userEvent.click(screen.getByRole('button', { name: 'Tirar o turbo de B' }))
  expect(tune).toHaveBeenLastCalledWith({ turbo: [] })
})

it('cria uma macro com passos da biblioteca e só salva sem conflito', async () => {
  macroStore.write([{ name: 'Combo', trigger: 'A', cycles: 1, intervalMs: 30, steps: [step, step] }])
  const tune = vi.fn()
  render(<TurboMacros settings={{ ...base, macros: [jump] }} tune={tune} />)
  await userEvent.click(screen.getByRole('button', { name: 'Nova macro' }))
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trazer da biblioteca' }), 'Combo')
  expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Combo')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Gatilho' }), 'LB')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar macro' }))
  expect(screen.getByText('"Pulo" e "Combo" usam o mesmo gatilho.')).toBeInTheDocument()
  expect(tune).not.toHaveBeenCalled()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'E também' }), 'Up')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Gatilho' }), 'RB')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar macro' }))
  expect(tune).toHaveBeenLastCalledWith({ macros: [jump, { name: 'Combo', trigger: ['RB', 'Up'], mode: 'once', intervalMs: 30, steps: [step, step] }] })
})

it('apaga uma macro e avisa sobre jogos online', async () => {
  const tune = vi.fn()
  render(<TurboMacros settings={{ ...base, macros: [jump] }} tune={tune} />)
  expect(screen.getByText(/jogos online proíbem/i)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Apagar Pulo' }))
  expect(tune).toHaveBeenLastCalledWith({ macros: [] })
})
