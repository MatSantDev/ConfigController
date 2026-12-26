// Contas da linha do tempo das macros: um bloco por passo, largura conforme a duração.
import type { Step } from './macros'

// px; abaixo disso não dá para clicar nem ler
export const MIN_BLOCK = 28
// ms
export const SNAP = 10
const MAX_MS = 0xffff

export interface Block { x: number; width: number }

export function layout(steps: readonly Step[], pxPerMs: number): Block[] {
  let x = 0
  return steps.map(({ ms }) => {
    const block = { x, width: Math.max(MIN_BLOCK, ms * pxPerMs) }
    x += block.width
    return block
  })
}

export function fitScale(steps: readonly Step[], width: number): number {
  // do mais longo ao mais curto: quem ficaria menor que o mínimo ocupa o mínimo, e o resto se divide
  const times = steps.map((s) => s.ms).sort((a, b) => b - a)
  let total = times.reduce((sum, ms) => sum + ms, 0)
  if (!(total > 0) || width <= 0) return 1
  let room = width
  while (times.length > 1 && times.at(-1)! * (room / total) < MIN_BLOCK) {
    total -= times.pop()!
    room -= MIN_BLOCK
  }
  return Math.max(room, MIN_BLOCK) / total
}

export function resized(ms: number, dx: number, pxPerMs: number): number {
  if (dx === 0) return ms
  // diminuir nunca aumenta um passo mais curto que 10 ms
  return Math.min(MAX_MS, Math.max(dx < 0 ? Math.min(ms, SNAP) : SNAP, Math.round((ms + dx / pxPerMs) / SNAP) * SNAP))
}

// center: onde está o meio do bloco arrastado. Ele passa de um vizinho ao cruzar o meio dele
export function dropIndex(blocks: readonly Block[], from: number, center: number): number {
  return blocks.filter((b, i) => i !== from && b.x + b.width / 2 < center).length
}

export function moveTo<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}

// posição do marcador da prévia, offset em ms dentro do passo
export function headX(blocks: readonly Block[], steps: readonly Step[], index: number, offset: number): number {
  const block = blocks[index]
  const ms = steps[index]?.ms
  return block ? block.x + (ms ? (offset / ms) * block.width : 0) : 0
}
