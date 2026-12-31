// Backup automático antes da primeira gravação: fica numa pasta do próprio app, não em Downloads.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { freePath } from './free-path.mjs'

export const KEEP = 10
// o nome que o app dava (e dá) ao automático, com o " (2)" de repetido
const AUTOMATIC = /^backup-ultimate2-antes-de-gravar( \(\d+\))?\.json$/i

export function backupPath(dir, name) {
  mkdirSync(dir, { recursive: true })
  return freePath(join(dir, name), existsSync)
}

export function prune(dir, keep = KEEP) {
  if (!existsSync(dir)) return
  const files = readdirSync(dir).filter((name) => name.endsWith('.json'))
    .map((name) => ({ path: join(dir, name), at: statSync(join(dir, name)).mtimeMs }))
    .sort((a, b) => b.at - a.at)
  for (const { path } of files.slice(keep)) rmSync(path)
}

// uma vez só: os antigos de Downloads vão para a lixeira. Depois disso, um backup posto lá é da pessoa
export async function discardOld(downloads, marker, trash) {
  if (existsSync(marker)) return
  try {
    for (const name of readdirSync(downloads)) if (AUTOMATIC.test(name)) await trash(join(downloads, name))
    writeFileSync(marker, '')
  } catch (error) {
    console.error(error)
  }
}
