import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './adapters/ui/App'
import { browserWiring } from './adapters/ui/wiring'
import { readBattery } from './adapters/battery'

// página oculta da bandeja: não monta a tela, só responde a bateria
if (location.search === '?bateria') window.readBattery = () => readBattery()
else {
  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <App wiring={browserWiring()} />
    </StrictMode>,
  )
}
