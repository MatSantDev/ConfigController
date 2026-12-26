import { useState, type ReactNode } from 'react'
import type { Snapshot } from '../../../application/config-session'
import type { ProfileMacro, SavedProfile } from '../../../domain/library'
import { XINPUT_MODE, isPresent } from '../../../domain/macros'
import { PIDS } from '../../../domain/packet'
import { gamepadModeName, profileLabel } from '../../../domain/values'
import { LibraryCard } from '../Library'
import type { State } from '../state'
import { activeProfile, firmware, themeLabel } from './info'
import { Switch, type Ctx } from './shared'

type ProfileProps = Ctx & { state: State; backup: ReactNode; onDefaults: () => void; onCopy: (to: 0 | 1 | 2, withMacros: boolean) => void; readMacros: () => Promise<ProfileMacro[] | null>; onApply: (saved: SavedProfile) => void; autoSave: boolean; onAutoSave: (on: boolean) => void }

export function Profile({ slot, edit, state, backup, onDefaults, onCopy, readMacros, onApply, autoSave, onAutoSave }: ProfileProps) {
  const snap = state.snap as Snapshot
  const read = snap.record.toDoc()
  const recorded = read.slots[state.profile]
  const macroCount = state.macros[state.profile]?.length
    ?? (read.gamepad_mode === XINPUT_MODE && recorded.flag === 'enabled' ? recorded.macros.records.filter(isPresent).length : 0)
  const [withMacros, setWithMacros] = useState(true)
  const pid = snap.info.devicePid
  return (
    <div className="cards">
      {slot.flag === 'enabled' && (
        <div className="card">
          <label htmlFor="profile-name">Nome do perfil</label>
          <input id="profile-name" name="profile-name" className="text" autoComplete="off" spellCheck={false} value={slot.name} maxLength={16} onChange={(e) => edit((s) => void (s.name = e.target.value))} />
          <p className="hint">Até 16 caracteres, aparece no app oficial.</p>
          <div className="row">
            <button type="button" onClick={onDefaults}>Voltar ao padrão</button>
            <button type="button" onClick={() => edit((s) => void (s.flag = 'off'))}>Apagar perfil</button>
          </div>
        </div>
      )}
      {slot.flag === 'enabled' && (
        <div className="card">
          <h3>Copiar este perfil</h3>
          <div className="row">
            {([0, 1, 2] as const).filter((i) => i !== state.profile).map((i) => (
              <button key={i} type="button" onClick={() => onCopy(i, withMacros && macroCount > 0)}>{`Copiar para o ${profileLabel(i)}`}</button>
            ))}
          </div>
          {macroCount > 0 && <Switch label={`Levar as macros junto (${macroCount})`} checked={withMacros} onChange={setWithMacros} />}
          <p className="hint">{`Substitui os ajustes do destino, que mantém o nome${macroCount > 0 && withMacros ? '; as macros dele também são trocadas' : ' e as macros dele'}. O tema de LED já vale para os três. Nada é gravado antes da revisão.`}</p>
        </div>
      )}
      <LibraryCard key={state.profile} slot={slot} target={profileLabel(state.profile)} mode={read.gamepad_mode} macroCount={macroCount} readMacros={readMacros} onApply={onApply} />
      {backup}
      <div className="card">
        <h3>Gravação</h3>
        <Switch label="Salvar automaticamente" checked={autoSave} onChange={onAutoSave} />
        <p className="hint">Ligado, cada ajuste é gravado um segundo depois, sem pedir confirmação. Criar ou apagar perfil e voltar ao padrão continuam pedindo revisão.</p>
      </div>
      <section className="card" aria-labelledby="info-title">
        <h3 id="info-title">Controle</h3>
        <dl className="info">
          <dt>Firmware</dt>
          <dd>{firmware(snap)}</dd>
          <dt>PID reportado</dt>
          <dd translate="no">{`0x${pid.toString(16).padStart(4, '0')} (${PIDS[pid] ?? '?'})`}</dd>
          <dt>Modo</dt>
          <dd>{gamepadModeName(read.gamepad_mode)}</dd>
          <dt>Perfil ativo</dt>
          <dd>{activeProfile(read)}</dd>
          <dt>Tema de LED</dt>
          <dd>{themeLabel(snap.theme)}</dd>
        </dl>
        <p className="hint">Com a sessão aberta, a página fica lendo o controle para ele atender a configuração.</p>
      </section>
    </div>
  )
}
