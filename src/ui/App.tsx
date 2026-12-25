import { useState } from 'react'
import { ButtonsPage } from './config/ButtonsPage'
import { GyroPage } from './config/GyroPage'
import { MacrosPage } from './config/MacrosPage'
import { ProfilesPage } from './config/ProfilesPage'
import { RumbleLedPage } from './config/RumbleLedPage'
import { SticksPage } from './config/SticksPage'
import { ConnectPage } from './ConnectPage'
import { ManualPage } from './ManualPage'
import { SaveBar } from './SaveBar'
import { TestPage } from './TestPage'
import { useController } from './useController'

const PAGES = ['Teste', 'Conectar', 'Botões', 'Sticks e gatilhos', 'Vibração e luzes', 'Giroscópio', 'Macros', 'Perfis e backup', 'Manual'] as const
type Page = (typeof PAGES)[number]
const CONFIG: Page[] = ['Botões', 'Sticks e gatilhos', 'Vibração e luzes', 'Giroscópio', 'Macros', 'Perfis e backup']

export function App() {
  const [page, setPage] = useState<Page>('Teste')
  const c = useController()
  const isConfig = CONFIG.includes(page)
  const slot = c.doc?.slots[c.profile]

  function content() {
    if (page === 'Teste') return <TestPage />
    if (page === 'Conectar') return <ConnectPage c={c} />
    if (page === 'Manual') return <ManualPage />
    if (!c.loaded || !slot) {
      return (
        <main>
          <p className="aviso">Conecte o controle para configurar.</p>
          <button type="button" className="acao" onClick={() => setPage('Conectar')}>Ir para Conectar</button>
        </main>
      )
    }
    if (page === 'Macros') return <main><MacrosPage c={c} /></main>
    if (page === 'Perfis e backup') return <main><ProfilesPage c={c} /></main>
    if (slot.flag !== 'enabled') {
      return (
        <main>
          <p className="aviso">Este perfil está vazio.</p>
          <button type="button" className="acao" onClick={() => setPage('Perfis e backup')}>Criar perfil</button>
        </main>
      )
    }
    return (
      <main>
        {page === 'Botões' && <ButtonsPage slot={slot} edit={c.edit} />}
        {page === 'Sticks e gatilhos' && <SticksPage slot={slot} edit={c.edit} />}
        {page === 'Vibração e luzes' && <RumbleLedPage slot={slot} edit={c.edit} theme={c.theme} setTheme={c.setTheme} />}
        {page === 'Giroscópio' && <GyroPage slot={slot} edit={c.edit} />}
      </main>
    )
  }

  return (
    <>
      <header>
        <h1>Configurador Ultimate 2</h1>
        <nav>
          {PAGES.map((p) => (
            <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)}>{p}</button>
          ))}
        </nav>
      </header>
      {c.demo && c.loaded && <p className="faixa">Modo demonstração: nada vai para um controle de verdade.</p>}
      {c.status && <p className={`faixa ${c.status.tone}`} role="status">{c.status.text}</p>}
      {isConfig && c.loaded && c.doc && (
        <div className="perfis opcoes">
          {([0, 1, 2] as const).map((i) => (
            <button type="button" key={i} aria-pressed={i === c.profile} onClick={() => c.setProfile(i)}>
              {c.doc!.slots[i].flag === 'enabled' ? `${i + 1}. ${c.doc!.slots[i].name || 'sem nome'}` : `${i + 1}. vazio`}
            </button>
          ))}
        </div>
      )}
      <fieldset className="bloqueio" disabled={c.busy}>{content()}</fieldset>
      {c.loaded && <SaveBar c={c} />}
    </>
  )
}
