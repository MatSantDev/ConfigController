// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { epicGames, folderGames, gogGames, parseAcf, parseVdfPaths, pickExe, steamGames } from './scan.mjs'

let dir
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'jogos-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function file(path, content = 'x') {
  const full = join(dir, path)
  mkdirSync(join(full, '..'), { recursive: true })
  writeFileSync(full, content)
  return full
}

it('lê as bibliotecas e o jogo dos arquivos da Steam', () => {
  expect(parseVdfPaths('"0"\n{\n "path"  "D:\\\\Jogos\\\\Steam"\n}')).toEqual(['D:\\Jogos\\Steam'])
  expect(parseAcf('"AppState"{ "name" "Stardew Valley" "installdir" "Stardew Valley" }')).toEqual({ name: 'Stardew Valley', installdir: 'Stardew Valley' })
})

it('escolhe o .exe com o nome do jogo, sem instaladores nem relatórios de erro', () => {
  const files = [{ path: 'a/UnityCrashHandler64.exe', size: 900 }, { path: 'a/unins000.exe', size: 800 }, { path: 'a/outro.exe', size: 500 }, { path: 'a/HollowKnight.exe', size: 10 }]
  expect(pickExe(files, 'Hollow Knight')).toBe('a/HollowKnight.exe')
  expect(pickExe(files, 'Sem Parecido')).toBe('a/outro.exe')
  expect(pickExe([files[1]], 'x')).toBe(null)
})

it('acha os jogos das bibliotecas da Steam', async () => {
  const other = join(dir, 'outra')
  file('steam/steamapps/libraryfolders.vdf', `"path" "${other.replaceAll('\\', '\\\\')}"`)
  file('outra/steamapps/appmanifest_1.acf', '"name" "Celeste" "installdir" "Celeste"')
  const exe = file('outra/steamapps/common/Celeste/Celeste.exe')
  file('outra/steamapps/appmanifest_228980.acf', '"name" "Steamworks Common Redistributables" "installdir" "redist"')
  file('outra/steamapps/common/redist/vc_redist.x64.exe')
  expect(await steamGames(join(dir, 'steam'))).toEqual([{ name: 'Celeste.exe', title: 'Celeste', source: 'Steam', path: exe, exes: [exe] }])
})

it('usa o .exe que a Epic indica', async () => {
  const exe = file('hades/x64/Hades.exe')
  file('manifests/a.item', JSON.stringify({ DisplayName: 'Hades', InstallLocation: join(dir, 'hades'), LaunchExecutable: 'x64/Hades.exe' }))
  file('manifests/b.item', 'estragado')
  expect(await epicGames(join(dir, 'manifests'))).toEqual([{ name: 'Hades.exe', title: 'Hades', source: 'Epic', path: exe, exes: [exe] }])
})

it('lê os jogos da GOG do registro', () => {
  const exe = file('witcher/witcher3.exe')
  const out = `HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\1\r\n    gameName    REG_SZ    The Witcher 3\r\n    exe    REG_SZ    ${exe}\r\n`
  expect(gogGames(out)).toEqual([{ name: 'witcher3.exe', title: 'The Witcher 3', source: 'GOG', path: exe, exes: [exe] }])
})

it('numa pasta escolhida, cada subpasta é um jogo', async () => {
  const a = file('pasta/Jogo A/bin/JogoA.exe')
  const solto = file('pasta/solto.exe')
  file('pasta/vazia/leia.txt')
  expect((await folderGames(join(dir, 'pasta'))).map((g) => [g.title, g.path])).toEqual([['Jogo A', a], ['solto', solto]])
})

it('a mesma biblioteca escrita com outras maiúsculas não repete o jogo, e o SteamVR fica de fora', async () => {
  file('steam/steamapps/libraryfolders.vdf', `"path" "${join(dir, 'STEAM').replaceAll('\\', '\\\\')}"`)
  file('steam/steamapps/appmanifest_1.acf', '"name" "Celeste" "installdir" "Celeste"')
  file('steam/steamapps/common/Celeste/Celeste.exe')
  file('steam/steamapps/appmanifest_2.acf', '"name" "SteamVR" "installdir" "SteamVR"')
  file('steam/steamapps/common/SteamVR/vrserver.exe')
  expect((await steamGames(join(dir, 'steam'))).map((g) => g.title)).toEqual(['Celeste'])
})

it('lê o launcher novo da Epic: vale a última linha de cada jogo, com o nome do catálogo', async () => {
  const bread = file('BreadandFredy2rZ4/Bread&Fred.exe')
  file('BreadandFredy2rZ4/EOSBootstrapper.exe', 'maior que o jogo')
  const rocket = file('rocketleague/Binaries/Win64/RocketLeague.exe')
  const rocketStarter = file('rocketleague/Binaries/Win64/Launcher.exe', 'xx')
  const fortnite = file('Fortnite/FortniteGame/Binaries/Win64/FortniteClient-Win64-Shipping.exe')
  const line = (installationId, folder, itemId, launchExecutable) =>
    JSON.stringify({ installationId, dir: join(dir, folder), itemId, launchExecutable })
  file('novo/installations.jsonl', [
    '{"version":1,"entries":4}',
    line('1', 'BreadandFredy2rZ4', 'pao', 'Bread&Fred.exe'),
    line('2', 'antiga', 'rl', 'Binaries/Win64/Launcher.exe'),
    line('2', 'rocketleague', 'rl', 'Binaries/Win64/Launcher.exe'),
    line('3', 'Fortnite', 'fn', 'FortniteGame/Binaries/Win64/FortniteBootstrapper.exe'),
    line('4', 'apagado', 'x', 'x.exe'),
    'linha cortada{',
  ].join('\n'))
  const item = (title) => ({ item: { title } })
  file('novo/cache/prod/catalog-cache.json', JSON.stringify({ items: { pao: item('Bread and Fred'), rl: item('Rocket League') } }))
  const found = await epicGames(join(dir, 'manifests'), join(dir, 'novo'))
  expect(found.map((g) => [g.title, g.path, g.exes])).toEqual([
    ['Bread and Fred', bread, [bread]],
    ['Rocket League', rocket, [rocket, rocketStarter]],
    ['Fortnite', fortnite, [fortnite]],
  ])
})

it('jogo anotado pelos dois launchers da Epic aparece uma vez', async () => {
  file('hades/Hades.exe')
  file('manifests/a.item', JSON.stringify({ DisplayName: 'Hades', InstallLocation: join(dir, 'hades'), LaunchExecutable: 'Hades.exe' }))
  file('novo/installations.jsonl', JSON.stringify({ installationId: '1', dir: join(dir, 'hades'), launchExecutable: 'Hades.exe' }))
  expect(await epicGames(join(dir, 'manifests'), join(dir, 'novo'))).toHaveLength(1)
})
