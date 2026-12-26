// o que o processo principal sabe da bateria (electron/battery-history.mjs)
export interface BatteryReport {
  // trechos no mesmo nível, do mais antigo ao mais novo
  runs: { from: number; to: number; level: number }[]
  now: { level: number | null; charging: boolean; hoursLeft: number | null }
  // usos recentes, com quanto duraria uma carga inteira no ritmo de cada um
  uses: { from: number; to: number; start: number; end: number; hoursPerCharge: number }[]
}
