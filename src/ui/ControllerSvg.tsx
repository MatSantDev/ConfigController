import { PROTOCOL_NAME } from '../input/recorder'
import type { InputId, Snapshot } from '../input/snapshot'

export function ControllerSvg({ snapshot, selected, onSelect }: {
  snapshot: Snapshot; selected?: string; onSelect?: (id: InputId) => void
}) {
  const { active, left, right } = snapshot
  const on = (id: InputId) =>
    ['tecla', active.has(id) && 'on', selected === (PROTOCOL_NAME[id] ?? id) && 'escolhida'].filter(Boolean).join(' ')
  const pick = (id: InputId) => onSelect && { onClick: () => onSelect(id), style: { cursor: 'pointer' } }

  const round = (id: InputId, cx: number, cy: number, r: number, label: string) => (
    <g className={on(id)} {...pick(id)}>
      <circle cx={cx} cy={cy} r={r} />
      <text x={cx} y={cy}>{label}</text>
    </g>
  )
  const box = (id: InputId, x: number, y: number, w: number, h: number, label: string) => (
    <g className={on(id)} {...pick(id)}>
      <rect x={x} y={y} width={w} height={h} rx={8} />
      <text x={x + w / 2} y={y + h / 2}>{label}</text>
    </g>
  )
  const stick = (move: InputId, click: InputId, cx: number, cy: number, pos: { x: number; y: number }, label: string) => (
    <g>
      <circle className={on(move)} cx={cx} cy={cy} r={42} />
      <g className={on(click)} {...pick(click)}>
        <circle cx={cx + pos.x * 18} cy={cy + pos.y * 18} r={24} />
        <text x={cx + pos.x * 18} y={cy + pos.y * 18}>{label}</text>
      </g>
    </g>
  )

  return (
    <svg className="controle" viewBox="0 0 600 400" role="img" aria-label="Desenho do controle">
      {box('LT', 105, 8, 90, 34, 'LT')}
      {box('RT', 405, 8, 90, 34, 'RT')}
      {box('LB', 95, 50, 110, 28, 'LB')}
      {box('RB', 395, 50, 110, 28, 'RB')}
      <path className="corpo" d="M150 85 H450 C520 90 560 190 575 300 C585 385 515 405 475 340 C450 300 425 285 390 285 H210 C175 285 150 300 125 340 C85 405 15 385 25 300 C40 190 80 90 150 85 Z" />
      {stick('LStick', 'LS', 150, 160, left, 'L')}
      {stick('RStick', 'RS', 370, 240, right, 'R')}
      {box('Up', 217, 204, 26, 30, '▲')}
      {box('Down', 217, 260, 26, 30, '▼')}
      {box('Left', 187, 234, 30, 26, '◀')}
      {box('Right', 243, 234, 30, 26, '▶')}
      {round('Y', 450, 125, 19, 'Y')}
      {round('X', 415, 160, 19, 'X')}
      {round('B', 485, 160, 19, 'B')}
      {round('A', 450, 195, 19, 'A')}
      {round('View', 245, 130, 14, '−')}
      {round('Home', 300, 125, 20, '⌂')}
      {round('Menu', 355, 130, 14, '+')}
    </svg>
  )
}
