import { useState } from 'react'
import { ConnectPage } from './ConnectPage'
import { ManualPage } from './ManualPage'
import { TestPage } from './TestPage'

const PAGES = ['Teste', 'Conectar', 'Manual'] as const

export function App() {
  const [page, setPage] = useState<(typeof PAGES)[number]>('Teste')
  return (
    <>
      <header>
        <h1>Configurador Ultimate 2</h1>
        <nav>
          {PAGES.map((p) => (
            <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
        </nav>
      </header>
      {page === 'Teste' && <TestPage />}
      {page === 'Conectar' && <ConnectPage />}
      {page === 'Manual' && <ManualPage />}
    </>
  )
}
