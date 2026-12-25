// roda uma operação com o controle mostrando o andamento e o erro na barra de status
import { useState, type Dispatch } from 'react'
import { NoAnswerError } from '../../../application/link'
import type { Action } from '../state'
import { NoChannelError } from '../wiring'

export function message(e: unknown): string {
  if (e instanceof NoAnswerError) {
    return 'O controle não respondeu. Mexa um analógico ou aperte um botão e tente de novo; se continuar, desconecte e reconecte o controle.'
  }
  return (e as Error).message
}

export function useRun(dispatch: Dispatch<Action>) {
  const [report, setReport] = useState('')

  async function run(text: string, job: () => Promise<void>) {
    dispatch({ type: 'busy', text })
    try {
      await job()
    } catch (e) {
      if (e instanceof NoChannelError) setReport(e.report)
      dispatch({ type: 'failed', text: message(e) })
    }
  }

  return { run, report, clearReport: () => setReport('') }
}

export type Run = ReturnType<typeof useRun>['run']
