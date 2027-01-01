import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PRESETS } from '../../domain/virtual'
import { KeyMapping } from './KeyMapping'

it('troca o que um botão aperta, e "nada" o tira do mapa', async () => {
  const tune = vi.fn()
  render(<KeyMapping map={PRESETS.game} tune={tune} />)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'A' }), '')
  const { A: _, ...rest } = PRESETS.game.buttons
  expect(tune).toHaveBeenLastCalledWith({ keys: { ...PRESETS.game, buttons: rest } })
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'B' }), 'Enter')
  expect(tune.mock.lastCall![0].keys.buttons.B).toBe('Enter')
})

it('os modelos preenchem tudo, e cada analógico tem o seu uso', async () => {
  const tune = vi.fn()
  render(<KeyMapping map={PRESETS.desktop} tune={tune} />)
  await userEvent.click(screen.getByRole('button', { name: 'Modelo: jogo' }))
  expect(tune).toHaveBeenLastCalledWith({ keys: PRESETS.game })
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Analógico esquerdo' }), 'arrows')
  expect(tune.mock.lastCall![0].keys.left).toBe('arrows')
})
