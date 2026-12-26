import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BatteryReport } from '../../domain/battery-report'
import { BatteryCard } from './BatteryCard'

const HOUR = 3600_000
function desktop(report: BatteryReport) {
  window.desktop = { battery: async () => report } as unknown as NonNullable<Window['desktop']>
}
afterEach(() => void Reflect.deleteProperty(window, 'desktop'))

it('mostra o nível, quanto falta, o gráfico e os usos recentes', async () => {
  const t = Date.now()
  desktop({
    runs: [{ from: t - 30 * HOUR, to: t - 29 * HOUR, level: 90 }, { from: t - HOUR, to: t, level: 71 }],
    now: { level: 71, charging: false, hoursLeft: 11.8 },
    uses: [{ from: t - 3 * HOUR, to: t, start: 80, end: 71, hoursPerCharge: 16.6 }],
  })
  const { container } = render(<BatteryCard />)
  expect(await screen.findByText('71%')).toBeInTheDocument()
  expect(screen.getByText('Cerca de 12 h restantes')).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: '80% → 71%' })).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'cerca de 17 h' })).toBeInTheDocument()
  // nas 24 h só entra a leitura recente; nos 7 dias, as duas
  expect(container.querySelectorAll('polyline')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: '7 dias' }))
  expect(container.querySelectorAll('polyline')).toHaveLength(2)
})

it('sem dados explica o que falta', async () => {
  desktop({ runs: [], now: { level: null, charging: false, hoursLeft: null }, uses: [] })
  render(<BatteryCard />)
  expect(await screen.findByText(/Ainda não há leituras/)).toBeInTheDocument()
})

it('fora do programa de Windows não aparece', () => {
  const { container } = render(<BatteryCard />)
  expect(container).toBeEmptyDOMElement()
})
