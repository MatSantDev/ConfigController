// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backupPath, discardOld, prune } from './backups.mjs'

const temp = () => mkdtempSync(join(tmpdir(), 'bkp-'))
const file = (dir, name, age = 0) => {
  writeFileSync(join(dir, name), '{}')
  const t = new Date(Date.now() - age * 60_000)
  utimesSync(join(dir, name), t, t)
}

it('cria a pasta e nunca passa por cima de um backup', () => {
  const dir = join(temp(), 'backups')
  const first = backupPath(dir, 'backup-ultimate2-antes-de-gravar.json')
  expect(first).toBe(join(dir, 'backup-ultimate2-antes-de-gravar.json'))
  writeFileSync(first, '{}')
  expect(backupPath(dir, 'backup-ultimate2-antes-de-gravar.json')).toBe(join(dir, 'backup-ultimate2-antes-de-gravar (2).json'))
})

it('guarda só os mais novos', () => {
  const dir = temp()
  for (let i = 0; i < 5; i++) file(dir, `${i}.json`, i)
  file(dir, 'nota.txt', 99)
  prune(dir, 3)
  expect(readdirSync(dir).sort()).toEqual(['0.json', '1.json', '2.json', 'nota.txt'])
})

it('manda para a lixeira só os automáticos antigos de Downloads, uma vez', async () => {
  const downloads = temp()
  const marker = join(temp(), 'limpo')
  for (const name of ['backup-ultimate2-antes-de-gravar.json', 'backup-ultimate2-antes-de-gravar (2).json', 'backup-ultimate2.json', 'foto.png']) file(downloads, name)
  const trashed = []
  await discardOld(downloads, marker, async (path) => void trashed.push(path))
  expect(trashed.sort()).toEqual([join(downloads, 'backup-ultimate2-antes-de-gravar (2).json'), join(downloads, 'backup-ultimate2-antes-de-gravar.json')])
  expect(existsSync(marker)).toBe(true)
  await discardOld(downloads, marker, async (path) => void trashed.push(path))
  expect(trashed).toHaveLength(2)
})

it('se a lixeira falhar, tenta de novo na próxima abertura', async () => {
  const downloads = temp()
  const marker = join(temp(), 'limpo')
  file(downloads, 'backup-ultimate2-antes-de-gravar.json')
  await discardOld(downloads, marker, async () => { throw new Error('em uso') })
  expect(existsSync(marker)).toBe(false)
})
