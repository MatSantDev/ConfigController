// Procura jogos instalados pelos registros de cada loja, ou dentro de uma pasta escolhida. Não varre o disco.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import { basename, join, normalize } from 'node:path'

const DEPTH = 3
// .exe que acompanham jogos e não são o jogo
const NOT_GAME = /unins|uninstall|setup|install|redist|crash|report|dxwebsetup|dotnet|easyanticheat|battleye|cefprocess|cefsharp|helper|prereq|updater/i
const NOT_A_GAME_TITLE = /redistributable|steamworks|proton|steam linux|soundtrack|dedicated server|steamvr/i

const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
const field = (text, key) => text.match(new RegExp(`"${key}"\\s+"((?:\\\\.|[^"\\\\])*)"`))?.[1].replace(/\\(.)/g, '$1')

export const parseVdfPaths = (text) => [...text.matchAll(/"path"\s+"((?:\\.|[^"\\])*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1'))
export const parseAcf = (text) => ({ name: field(text, 'name'), installdir: field(text, 'installdir') })

// os candidatos, do mais provável para o menos: nome parecido com o do jogo, depois o maior
export function rankExes(files, title) {
  const wanted = plain(title)
  const like = (path) => {
    const name = plain(basename(path).replace(/\.exe$/i, ''))
    return name === wanted ? 2 : name && (wanted.includes(name) || name.includes(wanted)) ? 1 : 0
  }
  return files.filter((f) => !NOT_GAME.test(basename(f.path))).sort((a, b) => like(b.path) - like(a.path) || b.size - a.size).map((f) => f.path)
}

export const pickExe = (files, title) => rankExes(files, title)[0] ?? null

const entries = (dir) => readdir(dir, { withFileTypes: true }).catch(() => [])

async function exesIn(dir, depth = DEPTH) {
  const out = []
  for (const e of await entries(dir)) {
    const path = join(dir, e.name)
    if (e.isDirectory() && depth > 1) out.push(...await exesIn(path, depth - 1))
    else if (e.isFile() && /\.exe$/i.test(e.name)) out.push({ path, size: (await stat(path).catch(() => ({ size: 0 }))).size })
  }
  return out
}

const game = (title, source, path, exes = [path]) => ({ name: basename(path), title, source, path, exes })

async function fromFolder(dir, title, source) {
  const exes = rankExes(await exesIn(dir), title)
  return exes.length ? game(title, source, exes[0], exes.slice(0, 8)) : null
}

export async function steamGames(root) {
  const vdf = await readFile(join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8').catch(() => '')
  // o Windows não liga para maiúsculas: a Steam escreve a própria pasta de dois jeitos
  const libraries = [...new Map([root, ...parseVdfPaths(vdf)].map((p) => [normalize(p).toLowerCase(), normalize(p)])).values()]
  const out = []
  for (const library of libraries) {
    const apps = join(library, 'steamapps')
    for (const e of await entries(apps)) {
      if (!/^appmanifest_\d+\.acf$/i.test(e.name)) continue
      const { name, installdir } = parseAcf(await readFile(join(apps, e.name), 'utf8').catch(() => ''))
      if (!name || !installdir || NOT_A_GAME_TITLE.test(name)) continue
      const found = await fromFolder(join(apps, 'common', installdir), name, 'Steam')
      if (found) out.push(found)
    }
  }
  return out
}

export async function epicGames(manifests) {
  const out = []
  for (const e of await entries(manifests)) {
    if (!e.name.endsWith('.item')) continue
    try {
      const data = JSON.parse(await readFile(join(manifests, e.name), 'utf8'))
      const path = join(data.InstallLocation, data.LaunchExecutable)
      if (data.DisplayName && /\.exe$/i.test(path) && existsSync(path)) out.push(game(data.DisplayName, 'Epic', path))
    } catch {
      // manifesto ilegível: os outros continuam valendo
    }
  }
  return out
}

// saída de "reg query ...\GOG.com\Games /s"
export function gogGames(output) {
  return output.split(/\r?\n(?=HKEY_)/).flatMap((block) => {
    const value = (key) => block.match(new RegExp(`^\\s+${key}\\s+REG_SZ\\s+(.+?)\\s*$`, 'm'))?.[1]
    const [title, path] = [value('gameName'), value('exe')]
    return title && path && existsSync(path) ? [game(title, 'GOG', path)] : []
  })
}

export async function folderGames(dir) {
  const out = []
  for (const e of await entries(dir)) {
    const path = join(dir, e.name)
    if (e.isDirectory()) {
      const found = await fromFolder(path, e.name, 'Pasta')
      if (found) out.push(found)
    } else if (/\.exe$/i.test(e.name) && !NOT_GAME.test(e.name)) out.push(game(e.name.replace(/\.exe$/i, ''), 'Pasta', path))
  }
  return out.sort((a, b) => a.title.localeCompare(b.title))
}

// chave ou valor que não existe é o caso comum (loja não instalada): volta vazio
const reg = (args) => new Promise((resolve) => {
  execFile('cmd.exe', ['/d', '/s', '/c', `chcp 65001>nul && reg query ${args}`], { windowsHide: true, windowsVerbatimArguments: true }, (error, out) => resolve(error ? '' : out))
})

export async function storeGames(env = process.env) {
  const steam = (await reg('HKCU\\Software\\Valve\\Steam /v SteamPath')).match(/SteamPath\s+REG_SZ\s+(.+?)\s*$/m)?.[1]
  const all = [
    ...(steam ? await steamGames(normalize(steam)) : []),
    ...await epicGames(join(env.ProgramData ?? 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')),
    ...gogGames(await reg('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games /s')),
  ]
  return all.sort((a, b) => a.title.localeCompare(b.title))
}

// um .exe escolhido à mão
export const manualGame = (path) => game(basename(path).replace(/\.exe$/i, ''), 'Manual', path)
