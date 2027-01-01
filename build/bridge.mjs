// Compila a ponte (bridge/*.cs) em build/bridge. No Windows usa o csc.exe que já vem com o sistema;
// fora dele, o mcs do Mono, só para conferir que compila.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const VIGEM = {
  url: 'https://api.nuget.org/v3-flatcontainer/nefarius.vigem.client/1.21.256/nefarius.vigem.client.1.21.256.nupkg',
  sha256: 'ff460031b33e0882cd1166fe2d072d0fe97578480c61ed85dccfa6c930fdb55e',
}
const windows = process.platform === 'win32'

export function compiler() {
  if (windows) {
    const csc = join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
    return existsSync(csc) ? csc : null
  }
  try {
    execFileSync('mcs', ['--version'], { stdio: 'ignore' })
    return 'mcs'
  } catch {
    return null
  }
}

export const run = (exe, args) => execFileSync(windows ? exe : 'mono', windows ? args : [exe, ...args], { encoding: 'utf8' })

async function build() {
  const csc = compiler()
  if (!csc) throw new Error('Não achei o compilador de C# (csc.exe no Windows, mcs no Linux).')
  const root = fileURLToPath(new URL('..', import.meta.url))
  const out = join(root, 'build', 'bridge')
  const work = mkdtempSync(join(tmpdir(), 'ponte-'))
  try {
    const response = await fetch(VIGEM.url)
    if (!response.ok) throw new Error(`Não baixei a biblioteca do ViGEm: ${response.status}`)
    const zip = Buffer.from(await response.arrayBuffer())
    if (createHash('sha256').update(zip).digest('hex') !== VIGEM.sha256) throw new Error('A biblioteca do ViGEm baixada não confere com a esperada.')
    const file = join(work, 'vigem.zip')
    writeFileSync(file, zip)
    // o tar do Windows abre zip; o do Linux, não
    if (windows) execFileSync(join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', file, '-C', work])
    else execFileSync('unzip', ['-q', file, '-d', work])

    mkdirSync(out, { recursive: true })
    const dll = join(out, 'Nefarius.ViGEm.Client.dll')
    copyFileSync(join(work, 'lib', 'netstandard2.0', 'Nefarius.ViGEm.Client.dll'), dll)
    execFileSync(csc, [
      '-nologo', '-optimize+', '-platform:x64', '-target:exe',
      `-out:${join(out, 'bridge.exe')}`,
      `-reference:${dll}`,
      `-reference:${windows ? join(dirname(csc), 'netstandard.dll') : '/usr/lib/mono/4.8-api/Facades/netstandard.dll'}`,
      // o csc do Windows só entende C# 5: o mcs tem que recusar o mesmo
      ...(windows ? [] : ['-langversion:5']),
      ...['Mapping.cs', 'Engine.cs', 'Keys.cs', 'Bridge.cs'].map((name) => join(root, 'bridge', name)),
    ], { stdio: 'inherit' })
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build()
