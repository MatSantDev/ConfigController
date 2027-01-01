// Jogos cadastrados: ao abrir um deles, o app grava o perfil escolhido no Perfil 3 e o ativa.
import { useEffect, useState } from 'react'
import type { FoundGame } from '../../domain/found-game'
import type { GameRule } from '../../domain/games'
import { upsert } from '../../domain/library'
import { GameDiary } from './GameDiary'
import { gameStore, profileStore } from './library-store'

const RUNNING_MS = 5000
const fileName = (path: string) => path.split(/[\\/]/).pop()!
const titleOf = (g: GameRule) => g.title ?? g.name.replace(/\.exe$/i, '')
const lower = (names: readonly string[]) => new Set(names.map((n) => n.toLowerCase()))

function GameIcon({ path }: { path?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let stop = false
    if (path) void window.desktop!.icon(path).then((url) => { if (!stop) setSrc(url) })
    return () => { stop = true }
  }, [path])
  return <span className="game-icon" aria-hidden="true">{src ? <img src={src} alt="" /> : '🎮'}</span>
}

export function Games() {
  const desktop = window.desktop!
  const games = gameStore.use()
  const profiles = profileStore.use()
  const [open, setOpen] = useState<string[]>([])
  // null = busca fechada
  const [found, setFound] = useState<FoundGame[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const [exe, setExe] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState('')
  const profile = chosen || (profiles[0]?.name ?? '')

  useEffect(() => {
    let stop = false
    const look = () => void desktop.running().then((names) => { if (!stop) setOpen(names) }, () => {})
    look()
    const timer = setInterval(look, RUNNING_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [])

  const save = (list: GameRule[]) => gameStore.write(upsert(gameStore.read(), list))
  const rule = (g: FoundGame, path: string): GameRule => ({ name: fileName(path), profile, title: g.title, source: g.source, path })

  async function search(job: () => Promise<FoundGame[] | null>) {
    setSearching(true)
    const list = await job().catch(() => [])
    setSearching(false)
    // null = a pessoa desistiu de escolher a pasta
    if (!list) return
    setFound(list)
    setChecked(new Set())
  }

  async function addByHand() {
    const picked = await desktop.pickExe()
    if (picked) save([rule(picked, picked.path)])
  }

  const added = lower(games.map((g) => g.name))
  const paths = new Set(games.map((g) => g.path))
  // quem trocou o .exe sugerido também já está na lista: vale qualquer um da pasta
  const fresh = (found ?? []).filter((g) => !g.exes.some((path) => paths.has(path) || added.has(fileName(path).toLowerCase())))
  const marked = fresh.filter((g) => checked.has(g.path))
  const running = lower(open)

  function addMarked() {
    save(marked.map((g) => rule(g, exe[g.path] ?? g.path)))
    setChecked(new Set())
  }

  function toggle(path: string) {
    const next = new Set(checked)
    if (!next.delete(path)) next.add(path)
    setChecked(next)
  }

  const options = profiles.map((p) => <option key={p.name}>{p.name}</option>)
  return (
    <section className="games" aria-labelledby="games-title">
      <header className="games-head">
        <div>
          <h2 id="games-title">Jogos</h2>
          <p className="hint">Usam o Perfil 3 do controle enquanto estiverem abertos. O que estiver nele é substituído, e o app precisa ficar na bandeja.</p>
        </div>
        {profiles.length > 0 && (
          <div className="row">
            <button type="button" disabled={searching} onClick={() => void search(desktop.scanStores)}>{searching ? 'Procurando…' : 'Procurar jogos'}</button>
            <button type="button" className="primary" onClick={() => void addByHand()}>Adicionar</button>
          </div>
        )}
      </header>

      {profiles.length === 0 && <p className="game-empty">Salve um perfil na biblioteca (aba Perfis) para cadastrar um jogo.</p>}
      {profiles.length > 0 && games.length === 0 && <p className="game-empty">Nenhum jogo ainda. Procure os instalados ou adicione o .exe à mão.</p>}

      <ul className="game-list">
        {games.map((g) => {
          const known = profiles.some((p) => p.name === g.profile)
          return (
            <li key={g.name} className="game">
              <GameIcon path={g.path} />
              <span className="game-name">
                <b translate="no">{titleOf(g)}</b>
                <small>{[g.source, fileName(g.path ?? g.name)].filter(Boolean).join(' · ')}{running.has(g.name.toLowerCase()) && <em> · aberto agora</em>}</small>
                {!known && <small className="missing">{`O perfil "${g.profile}" não está mais na biblioteca.`}</small>}
              </span>
              <select aria-label={`Perfil de ${titleOf(g)}`} value={known ? g.profile : ''} onChange={(e) => save([{ ...g, profile: e.target.value }])}>
                {!known && <option value="" disabled>Escolha um perfil</option>}
                {options}
              </select>
              <button type="button" aria-label={`Remover ${titleOf(g)}`} onClick={() => gameStore.remove(g)}>Remover</button>
            </li>
          )
        })}
      </ul>

      <GameDiary games={games} />

      {found && (
        <section className="game-found" aria-labelledby="found-title">
          <header className="games-head">
            <h3 id="found-title">{`Encontrados: ${fresh.length}`}</h3>
            <div className="row">
              <button type="button" disabled={searching} onClick={() => void search(desktop.scanFolder)}>Procurar em uma pasta</button>
              <button type="button" onClick={() => setFound(null)}>Fechar</button>
            </div>
          </header>
          {fresh.length === 0 && <p className="hint">Nenhum jogo novo. Tente escolher a pasta onde eles ficam.</p>}
          <ul className="game-list">
            {fresh.map((g) => (
              <li key={g.path} className="game">
                <label className="game-pick">
                  <input type="checkbox" checked={checked.has(g.path)} onChange={() => toggle(g.path)} />
                  <GameIcon path={exe[g.path] ?? g.path} />
                  <span className="game-name">
                    <b translate="no">{g.title}</b>
                    <small>{g.source}</small>
                  </span>
                </label>
                {g.exes.length > 1 && (
                  <select aria-label={`Arquivo de ${g.title}`} value={exe[g.path] ?? g.path} onChange={(e) => setExe({ ...exe, [g.path]: e.target.value })}>
                    {g.exes.map((path) => <option key={path} value={path}>{fileName(path)}</option>)}
                  </select>
                )}
              </li>
            ))}
          </ul>
          {fresh.length > 0 && (
            <div className="games-add">
              <label htmlFor="game-profile">Perfil</label>
              <select id="game-profile" value={profile} onChange={(e) => setChosen(e.target.value)}>{options}</select>
              <button type="button" className="primary" disabled={!marked.length} onClick={addMarked}>
                {`Adicionar ${marked.length} ${marked.length === 1 ? 'jogo' : 'jogos'}`}
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  )
}
