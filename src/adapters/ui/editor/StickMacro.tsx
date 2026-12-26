// confirmação para um botão virar (ou deixar de ser) direção de analógico: grava uma macro na hora
import { useState } from 'react'
import type { Cycles, MacroDraft } from '../../../domain/macros'
import { clearStickDraft, isStick, macroOf, stickDraft } from '../../../domain/stick-macro'
import type { Slot } from '../../../domain/types'
import type { ProfileIndex } from '../../../domain/values'
import { functionName } from '../names'

interface Props {
  slot: Slot
  profile: ProfileIndex
  button: string
  label: string
  wanted: string
  unsaved: boolean
  onSave: (draft: MacroDraft) => void
  onCancel?: () => void
}

export function StickMacro({ slot, profile, button, label, wanted, unsaved, onSave, onCancel }: Props) {
  const [mode, setMode] = useState<'loop' | 'once'>('loop')
  const [problem, setProblem] = useState('')
  const creating = isStick(wanted)
  const old = macroOf(slot, button)
  const cycles: Cycles = mode === 'once' ? 1 : mode
  const save = () => {
    try {
      const draft = creating ? stickDraft(slot, profile, button, wanted, cycles) : clearStickDraft(slot, profile, button, wanted)
      setProblem('')
      onSave(draft)
    } catch (e) {
      setProblem((e as Error).message)
    }
  }
  return (
    <div className="stick-macro" role="group" aria-label={`Analógico em ${label}`}>
      {creating ? (
        <>
          <p className="hint">{`O controle só move o analógico por um botão usando uma macro (são 4 por perfil).${old ? ` Substitui a macro ${old.index + 1} deste botão.` : ''}`}</p>
          <select aria-label={`Como ${label} move o analógico`} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="loop">Liga/desliga a cada aperto</option>
            <option value="once">Um toque rápido</option>
          </select>
          <p className="hint">O controle não tem um modo de mover só enquanto você segura.</p>
        </>
      ) : <p className="hint">{`${label} move o analógico por uma macro. Ela será apagada para o botão virar ${functionName(wanted)}.`}</p>}
      {unsaved && <p className="hint">Grave ou descarte as alterações pendentes antes.</p>}
      {problem && <p className="warn" role="alert">{problem}</p>}
      <div className="row">
        <button type="button" className="primary" disabled={unsaved} onClick={save}>{creating ? 'Gravar no controle' : 'Apagar macro e trocar'}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancelar</button>}
      </div>
    </div>
  )
}
