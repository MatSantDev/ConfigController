declare const __APP_VERSION__: string
declare const __BUILD_TIME__: string
interface DpadStickState {
  on: boolean
  status: 'off' | 'waiting' | 'active' | 'missing' | 'error'
  missing: ('vigem' | 'hidhide')[]
  message?: string
  reconnect?: boolean
  // teclado e mouse pausado pelo atalho no controle
  paused?: boolean
  settings: import('./domain/virtual').Virtual
  // os ajustes em uso são os do perfil do jogo aberto
  fromGame?: boolean
}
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
    dpadStick?(): Promise<DpadStickState>
    setDpadStick?(on: boolean): Promise<DpadStickState>
    tuneVirtual?(patch: Partial<import('./domain/virtual').Virtual>): Promise<DpadStickState>
    virtualAxes?(): Promise<number[] | null>
    battery(): Promise<import('./domain/battery-report').BatteryReport>
    diary(): Promise<import('./domain/play-log').PlaySession[]>
  }
}
