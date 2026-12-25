import { useEffect, useState } from 'react'
import { controllerMode } from '../../domain/mode'

const EVERY_MS = 2000

// getDevices só lista o que já foi autorizado, sem abrir janela nem falar com o controle
export function useControllerMode(): string | null {
  const [mode, setMode] = useState<string | null>(null)

  useEffect(() => {
    const hid = navigator.hid
    if (!hid?.getDevices) return
    let stop = false
    const read = () => void hid.getDevices().then((list) => { if (!stop) setMode(controllerMode(list)) }, () => {})
    read()
    const timer = setInterval(read, EVERY_MS)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [])

  return mode
}
