import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './adapters/ui/App'
import { browserWiring } from './adapters/ui/wiring'
import { readBattery } from './adapters/battery'
import { applyGameHidden, restoreGameHidden } from './adapters/game'

// páginas ocultas da bandeja: não montam a tela, só respondem a bateria ou gravam o perfil do jogo
if (location.search === '?bateria') window.readBattery = () => readBattery()
else if (location.search === '?jogo') {
  window.applyGame = (exe, needsBackup) => applyGameHidden(exe, needsBackup)
  window.restoreProfile = (slot) => restoreGameHidden(slot)
}
else {
  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <App wiring={browserWiring()} />
    </StrictMode>,
  )
}
