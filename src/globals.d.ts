declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string
// bandeja: lidos pelo processo principal do Electron
interface Window {
  lastBattery?: number | null
  readBattery?: () => Promise<number | null>
  applyGame?: (exe: string, needsBackup: boolean) => Promise<import('./adapters/game').GameResult>
  restoreProfile?: (slot: number) => Promise<import('./adapters/game').RestoreResult | import('./adapters/game').GameFailure>
  // só no programa do Windows (electron/preload.cjs)
  desktop?: {
    setGames(names: string[]): void
    scanStores(): Promise<import('./domain/found-game').FoundGame[]>
    // null = desistiu de escolher
    scanFolder(): Promise<import('./domain/found-game').FoundGame[] | null>
    pickExe(): Promise<import('./domain/found-game').FoundGame | null>
    icon(path: string): Promise<string | null>
    running(): Promise<string[]>
    battery(): Promise<import('./domain/battery-report').BatteryReport>
    diary(): Promise<import('./domain/play-log').PlaySession[]>
  }
}
