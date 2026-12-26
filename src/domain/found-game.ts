// um jogo achado no PC pelo processo principal (electron/scan.mjs)
export interface FoundGame {
  // nome do .exe, que é o que a bandeja vigia
  name: string
  title: string
  source: string
  path: string
  // outros .exe da pasta, caso o escolhido não seja o do jogo
  exes: string[]
}
