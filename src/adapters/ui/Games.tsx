// Jogos cadastrados: ao abrir um deles, o app grava o perfil escolhido no Perfil 3 e o ativa.
import { useState } from 'react'
import { upsert } from '../../domain/library'
import { gameStore, profileStore } from './library-store'

export function Games() {
  const games = gameStore.use()
  const profiles = profileStore.use()
  const [exe, setExe] = useState('')
  const [chosen, setChosen] = useState('')
  const profile = chosen || (profiles[0]?.name ?? '')

  function add() {
    gameStore.write(upsert(gameStore.read(), [{ name: exe, profile }]))
    setExe('')
  }

  return (
    <section className="card" aria-labelledby="games-title">
      <h3 id="games-title">Perfil por jogo</h3>
      <p className="hint">Ao abrir o jogo, o app grava o perfil no Perfil 3 do controle e o ativa.</p>
      <p className="warn">O que estiver no Perfil 3 do controle é substituído.</p>
      <p className="hint">Para usar, deixe o app aberto na bandeja.</p>
      {profiles.length === 0 ? <p className="hint">Salve um perfil na biblioteca (aba Perfil) para cadastrar um jogo.</p> : (
        <>
          <label htmlFor="game-file">Arquivo do jogo (.exe)</label>
          <input id="game-file" type="file" accept=".exe" onChange={(e) => { setExe(e.target.files?.[0]?.name ?? exe); e.target.value = '' }} />
          {exe && <p className="hint" translate="no">{exe}</p>}
          <label htmlFor="game-profile">Perfil da biblioteca</label>
          <select id="game-profile" value={profile} onChange={(e) => setChosen(e.target.value)}>
            {profiles.map((p) => <option key={p.name}>{p.name}</option>)}
          </select>
          <button type="button" disabled={!exe} onClick={add}>Adicionar</button>
        </>
      )}
      <ul className="library">
        {games.map((g) => (
          <li key={g.name}>
            <span translate="no">{g.name}</span>
            <small className="inline">{g.profile}</small>
            <button type="button" aria-label={`Apagar ${g.name}`} onClick={() => gameStore.remove(g)}>Apagar</button>
            {!profiles.some((p) => p.name === g.profile) && <small>{`O perfil "${g.profile}" não está mais na biblioteca.`}</small>}
          </li>
        ))}
      </ul>
    </section>
  )
}
