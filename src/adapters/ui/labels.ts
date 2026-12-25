import type { InputId, Snapshot } from '../../input/snapshot'

export const NAMES: Record<InputId, string> = {
  A: 'Botão A', B: 'Botão B', X: 'Botão X', Y: 'Botão Y',
  LB: 'Botão LB', RB: 'Botão RB', LT: 'Gatilho LT', RT: 'Gatilho RT',
  View: 'Botão Menos (−)', Menu: 'Botão Mais (+)', Home: 'Botão Home',
  LS: 'Clique do analógico esquerdo', RS: 'Clique do analógico direito',
  Up: 'Direcional para cima', Down: 'Direcional para baixo',
  Left: 'Direcional para a esquerda', Right: 'Direcional para a direita',
  L4: 'Botão L4', R4: 'Botão R4', PL: 'Traseiro PL', PR: 'Traseiro PR',
  LStick: 'Analógico esquerdo', RStick: 'Analógico direito',
}

function direction({ x, y }: { x: number; y: number }): string {
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'direita' : 'esquerda'
  return y > 0 ? 'baixo' : 'cima'
}

export function describeInput(id: InputId, s: Snapshot): string {
  if (id === 'LT') return `${NAMES.LT} (${Math.round(s.lt * 100)}%)`
  if (id === 'RT') return `${NAMES.RT} (${Math.round(s.rt * 100)}%)`
  if (id === 'LStick') return `${NAMES.LStick}: ${direction(s.left)}`
  if (id === 'RStick') return `${NAMES.RStick}: ${direction(s.right)}`
  return NAMES[id]
}
