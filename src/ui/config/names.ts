import type { BUTTONS } from '../../core/domain/record'

export type PhysicalButton = (typeof BUTTONS)[number]

export const BUTTON_NAMES: Record<PhysicalButton, string> = {
  A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT',
  L3: 'Clique analógico esq.', R3: 'Clique analógico dir.', Select: 'Menos (−)', Start: 'Mais (+)',
  Star: 'Star', Home: 'Home', Up: 'Direcional cima', Down: 'Direcional baixo', Left: 'Direcional esquerda', Right: 'Direcional direita',
  P1: 'PR (traseiro)', P2: 'PL (traseiro)', P3: 'L4', P4: 'R4',
}

export const FUNCTION_NAMES: Record<string, string> = {
  None: 'Desativado', A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT',
  L3: 'Clique analógico esq.', R3: 'Clique analógico dir.', Select: 'Menos (−)', Start: 'Mais (+)', Menu: 'Menu (+)',
  Home: 'Home', Up: 'Direcional cima', Down: 'Direcional baixo', Left: 'Direcional esquerda', Right: 'Direcional direita',
  Screenshot: 'Captura de tela', TurboSingle: 'Turbo', TurboAuto: 'Turbo automático',
  P1: 'PR', P2: 'PL', P3: 'L4', P4: 'R4', P5: 'P5',
  LS_Up: 'Analógico esq. ↑', LS_Down: 'Analógico esq. ↓', LS_Left: 'Analógico esq. ←', LS_Right: 'Analógico esq. →',
  RS_Up: 'Analógico dir. ↑', RS_Down: 'Analógico dir. ↓', RS_Left: 'Analógico dir. ←', RS_Right: 'Analógico dir. →',
}

export const functionName = (code: string) => FUNCTION_NAMES[code] ?? `Desconhecido (${code})`
