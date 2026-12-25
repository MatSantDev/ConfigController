declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string
// bandeja: lidos pelo processo principal do Electron
interface Window {
  lastBattery?: number | null
  readBattery?: () => Promise<number | null>
}
