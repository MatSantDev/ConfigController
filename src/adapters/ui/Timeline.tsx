// Linha do tempo da macro: um bloco por passo. Arrastar o bloco muda a ordem; a borda direita, a duração.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import type { Step } from '../../domain/macros'
import { dropIndex, fitScale, headX, layout, moveTo, resized } from '../../domain/timeline'
import { StepActions, StepBody, pressed, stepLabel, type StepsProps } from './StepEditor'

// menos que isto ainda é um clique
const CLICK_PX = 4
const ZOOM = 1.5
// px; abaixo disso "Pausa" sai cortado
const NARROW = 48
// uma macro curta não precisa ocupar a tela toda
const MAX_AUTO = 2
// perto da beirada, o arrasto rola a linha
const SCROLL_ZONE = 32
const SCROLL_BY = 14
const SCROLL_MS = 30

export type Head = { index: number; offset: number } | null

interface Drag {
  kind: 'order' | 'size'
  index: number
  startX: number
  startScroll: number
  dx: number
  moved: boolean
  scale: number
  // os passos de quando começou: se mudarem por fora, o arrasto não vale mais
  steps: readonly Step[]
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} s`

interface Props extends StepsProps {
  // gravando ou app ocupado
  disabled: boolean
  // recebe a posição da prévia direto, sem redesenhar os blocos a cada quadro
  headRef?: RefObject<((head: Head) => void) | null>
}

export function Timeline({ steps, setSteps, open, onOpen, capturing, onCapture, disabled, headRef }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const marker = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  // null = ajustada à tela
  const [zoom, setZoom] = useState<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  // o clique que o navegador manda depois de soltar um arrasto
  const skipClick = useRef(false)
  const focusNext = useRef<number | null>(null)
  const pointerX = useRef(0)

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setWidth(el.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const active = drag && drag.steps === steps && !disabled ? drag : null
  const scale = active?.scale ?? zoom ?? Math.min(MAX_AUTO, fitScale(steps, width))
  const base = layout(steps, scale)

  // como fica se soltar agora
  const to = active?.kind === 'order' && active.moved ? target(active, base) : null
  const sized = active?.kind === 'size' && active.moved ? steps.map((s, i) => (i === active.index ? { ...s, ms: sizeOf(active) } : s)) : steps
  const blocks = to === null || !active ? layout(sized, scale) : (() => {
    const order = moveTo(steps.map((_, i) => i), active.index, to)
    const placed = layout(order.map((i) => steps[i]!), scale)
    return steps.map((_, i) => (i === active.index ? { ...base[i]!, x: base[i]!.x + active.dx } : placed[order.indexOf(i)]!))
  })()
  const total = blocks.reduce((max, b) => Math.max(max, b.x + b.width), 0)

  useEffect(() => {
    if (open !== null) list.current?.children[open]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [open, steps.length])

  // o foco acompanha o passo movido pelo teclado
  useEffect(() => {
    if (focusNext.current === null) return
    list.current?.children[focusNext.current]?.querySelector('button')?.focus()
    focusNext.current = null
  }, [steps])

  useEffect(() => {
    if (!drag) return
    const stop = (e: globalThis.KeyboardEvent) => { 
      if (e.key !== 'Escape') return
      // ao soltar o botão do mouse ainda vem um clique
      skipClick.current = true
      setDrag(null)
    }
    window.addEventListener('keydown', stop)
    return () => window.removeEventListener('keydown', stop)
  }, [drag !== null])

  // segurando o bloco na beirada, a linha rola mesmo com o mouse parado
  const moving = !!active?.moved
  useEffect(() => {
    if (!moving) return
    const timer = setInterval(() => {
      const view = box.current!
      const { left, right } = view.getBoundingClientRect()
      const before = view.scrollLeft
      if (pointerX.current > right - SCROLL_ZONE) view.scrollLeft += SCROLL_BY
      else if (pointerX.current < left + SCROLL_ZONE) view.scrollLeft -= SCROLL_BY
      if (view.scrollLeft !== before) setDrag((d) => d && at(d, pointerX.current, view))
    }, SCROLL_MS)
    return () => clearInterval(timer)
  }, [moving])

  useEffect(() => {
    if (!headRef) return
    headRef.current = (head) => {
      const el = marker.current
      if (!el) return
      el.hidden = head === null
      if (!head) return
      const x = headX(blocks, sized, head.index, head.offset)
      el.style.transform = `translateX(${x}px)`
      const view = box.current!
      if (x < view.scrollLeft || x > view.scrollLeft + view.clientWidth - SCROLL_ZONE) view.scrollLeft = x - SCROLL_ZONE
    }
    return () => { headRef.current = null }
  })

  function reorder(from: number, dest: number) {
    if (from === dest) return
    setSteps(moveTo(steps, from, dest))
    // o passo aberto continua aberto no lugar novo; chamar sempre também desfaz uma captura esperando botão
    onOpen(open === null ? null : moveTo(steps.map((_, i) => i), from, dest).indexOf(open))
  }

  function resize(index: number, ms: number) {
    // a escala fica: se ela se ajustasse, tudo pularia ao soltar
    setZoom(scale)
    if (ms !== steps[index]!.ms) setSteps(steps.map((s, i) => (i === index ? { ...s, ms } : s)))
  }

  function start(e: PointerEvent<HTMLElement>, index: number, kind: Drag['kind']) {
    skipClick.current = false
    if (disabled || e.button !== 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setDrag({ kind, index, startX: e.clientX, startScroll: box.current!.scrollLeft, dx: 0, moved: false, scale, steps })
  }

  function follow(e: PointerEvent<HTMLElement>) {
    if (!active) return
    pointerX.current = e.clientX
    setDrag(at(active, e.clientX, box.current!))
  }

  function drop(e: PointerEvent<HTMLElement>) {
    setDrag(null)
    if (drag?.moved) skipClick.current = true
    if (!active) return
    // o último movimento pode chegar junto com o soltar, antes de a tela atualizar
    const end = at(active, e.clientX, box.current!)
    if (!end.moved) return
    skipClick.current = true
    if (end.kind === 'order') reorder(end.index, target(end, base))
    else resize(end.index, sizeOf(end))
  }

  function keys(e: KeyboardEvent, i: number) {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by || (!e.altKey && !e.shiftKey)) return
    // Alt+seta também é o voltar do navegador
    e.preventDefault()
    if (disabled) return
    if (e.altKey) {
      if (i + by < 0 || i + by >= steps.length) return
      focusNext.current = i + by
      reorder(i, i + by)
    } else resize(i, resized(steps[i]!.ms, by * 10, 1))
  }

  const pointer = (i: number, kind: Drag['kind']) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => start(e, i, kind),
    onPointerMove: follow,
    onPointerUp: drop,
    onPointerCancel: () => setDrag(null),
  })
  const step = open === null ? undefined : steps[open]

  return (
    <div className="timeline">
      <div className="timeline-tools">
        <span className="hint">{`Total: ${seconds(sized.reduce((sum, s) => sum + s.ms, 0))}`}</span>
        <button type="button" className="small" aria-label="Menos zoom" title="Menos zoom" onClick={() => setZoom(scale / ZOOM)}>−</button>
        <button type="button" className="small" aria-label="Mais zoom" title="Mais zoom" onClick={() => setZoom(scale * ZOOM)}>+</button>
        <button type="button" className="small" disabled={zoom === null} onClick={() => setZoom(null)}>Ajustar à tela</button>
      </div>
      <div className="timeline-view" ref={box}>
        <ol ref={list} style={{ width: total }} data-dragging={active?.moved ? active.kind : undefined}>
          {steps.map((s, i) => {
            const label = pressed(s)
            const ms = sized[i]!.ms
            const held = active?.moved && active.index === i
            return (
              <li key={i} style={{ width: blocks[i]!.width, transform: `translateX(${blocks[i]!.x}px)` }} data-open={open === i || undefined} data-held={held || undefined} data-pause={!label.length || undefined}
                // na linha toda: a borda de um bloco estreito também abre o passo
                onClick={() => {
                  const skip = skipClick.current
                  skipClick.current = false
                  if (!skip) onOpen(open === i ? null : i)
                }}>
                <button type="button" aria-expanded={open === i} aria-label={stepLabel(sized[i]!, i)} title={stepLabel(sized[i]!, i)} {...pointer(i, 'order')}
                  onKeyDown={(e) => keys(e, i)}>
                  <span className="block-keys">{label.join(' + ') || (blocks[i]!.width < NARROW ? '–' : 'Pausa')}</span>
                  <small>{ms}</small>
                </button>
                <span data-edge="" aria-hidden="true" {...pointer(i, 'size')} />
              </li>
            )
          })}
        </ol>
        <div className="timeline-head" ref={marker} hidden aria-hidden="true" />
      </div>
      <p className="hint">Arraste um bloco para mudar a ordem, ou a borda direita dele para mudar a duração (em ms). No teclado: Alt + setas e Shift + setas.</p>
      {open !== null && step && (
        <div className="timeline-step">
          <div className="step-head">
            <b>{`Passo ${open + 1}`}</b>
            <StepActions step={step} index={open} count={steps.length} setSteps={setSteps} onOpen={onOpen} sideways />
          </div>
          <StepBody step={step} index={open} setSteps={setSteps} capturing={capturing} onCapture={onCapture} />
        </div>
      )}
    </div>
  )
}

function at(d: Drag, x: number, view: HTMLElement): Drag {
  const dx = x - d.startX + view.scrollLeft - d.startScroll
  return { ...d, dx, moved: d.moved || Math.abs(dx) >= CLICK_PX }
}
const target = (d: Drag, base: ReturnType<typeof layout>) => dropIndex(base, d.index, base[d.index]!.x + base[d.index]!.width / 2 + d.dx)
// o bloco de largura mínima é maior que o tempo dele: a conta parte do tempo, não da largura
const sizeOf = (d: Drag) => resized(d.steps[d.index]!.ms, d.dx, d.scale)
