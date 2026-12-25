import { useEffect, useState } from 'react'
import { readSnapshot, type Snapshot } from '../../input/snapshot'

function findPad(): Gamepad | null {
  const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => p !== null && p.connected)
  return pads.find((p) => /2dc8|8bitdo/i.test(p.id)) ?? pads[0] ?? null
}

export function useGamepad(): { snapshot: Snapshot; name: string | null } {
  const [state, setState] = useState(() => ({ snapshot: readSnapshot(null), name: null as string | null }))

  useEffect(() => {
    let frame = 0
    let last = ''
    const tick = () => {
      const pad = findPad()
      const snapshot = readSnapshot(pad)
      const key = JSON.stringify([pad?.id, [...snapshot.active], snapshot.left, snapshot.right, snapshot.lt, snapshot.rt, snapshot.standard])
      if (key !== last) {
        last = key
        setState({ snapshot, name: pad?.id ?? null })
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [])

  return state
}
