// Compila e roda bridge/test/E2E.cs contra a ponte de build/bridge. Só no Windows, com o ViGEmBus instalado.
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compiler } from './bridge.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'build', 'bridge')
const csc = compiler()
const exe = join(out, 'e2e.exe')

execFileSync(csc, [
  '-nologo', '-platform:x64', `-out:${exe}`,
  `-reference:${join(out, 'Nefarius.ViGEm.Client.dll')}`,
  `-reference:${join(dirname(csc), 'netstandard.dll')}`,
  join(root, 'bridge', 'test', 'E2E.cs'),
], { stdio: 'inherit' })
try {
  execFileSync(exe, [join(out, 'bridge.exe')], { stdio: 'inherit', timeout: 120_000 })
} finally {
  // não vai para o instalador
  execFileSync('cmd', ['/c', 'del', exe])
}
