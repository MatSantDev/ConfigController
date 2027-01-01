// Aba Perfis: o que leva ajustes de um lugar a outro (cópia entre os três, biblioteca e backup).
import { useState, type ReactNode } from 'react'
import type { Snapshot } from '../../../application/config-session'
import type { ProfileMacro, SavedProfile } from '../../../domain/library'
import { XINPUT_MODE, isPresent } from '../../../domain/macros'
import type { ConfigDoc } from '../../../domain/types'
import { profileLabel, type ProfileIndex } from '../../../domain/values'
import { LibraryCard } from '../Library'
import type { Action, State } from '../state'
import { Switch } from './shared'

interface Props {
  state: State
  dispatch: (action: Action) => void
  backup: ReactNode
  readMacros: (n: ProfileIndex) => Promise<ProfileMacro[] | null>
}

export function Profiles({ state, dispatch, backup, readMacros }: Props) {
  const n = state.profile
  const slot = (state.doc as ConfigDoc).slots[n]
  const read = (state.snap as Snapshot).record.toDoc()
  const recorded = read.slots[n]
  const macroCount = state.macros[n]?.length
    ?? (read.gamepad_mode === XINPUT_MODE && recorded.flag === 'enabled' ? recorded.macros.records.filter(isPresent).length : 0)
  const [withMacros, setWithMacros] = useState(true)
  const copy = async (to: ProfileIndex) => {
    const macros = withMacros && macroCount > 0 ? await readMacros(n) : []
    if (macros) dispatch({ type: 'copy', from: n, to, macros })
  }
  return (
    <div className="cards">
      {slot.flag === 'enabled' && (
        <div className="card">
          <h3>Copiar este perfil</h3>
          <div className="row">
            {([0, 1, 2] as const).filter((i) => i !== n).map((i) => (
              <button key={i} type="button" onClick={() => void copy(i)}>{`Copiar para o ${profileLabel(i)}`}</button>
            ))}
          </div>
          {macroCount > 0 && <Switch label={`Levar as macros junto (${macroCount})`} checked={withMacros} onChange={setWithMacros} />}
          <p className="hint">{`Substitui os ajustes do destino, que mantém o nome${macroCount > 0 && withMacros ? '; as macros dele também são trocadas' : ' e as macros dele'}. O tema de LED já vale para os três. Nada é gravado antes da revisão.`}</p>
        </div>
      )}
      <LibraryCard key={n} slot={slot} target={profileLabel(n)} mode={read.gamepad_mode} macroCount={macroCount} readMacros={() => readMacros(n)}
        onApply={(saved: SavedProfile) => dispatch({ type: 'apply', saved })} />
      {backup}
    </div>
  )
}
