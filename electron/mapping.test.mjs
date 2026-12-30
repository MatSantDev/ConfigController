// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compiler, run } from '../build/bridge.mjs'

const TEST = `class T { static void Main(string[] a) {
  if (a[0] == "pick") {
    System.Console.Write(Mapping.Pick(System.Array.ConvertAll(a[1].Split(','), int.Parse)));
    return;
  }
  short x, y;
  Mapping.Stick(ushort.Parse(a[0]), short.Parse(a[1]), short.Parse(a[2]), out x, out y);
  System.Console.Write(x + "," + y);
} }`

// sem compilador de C# na máquina não há o que provar
it.skipIf(!compiler())('o direcional manda no eixo dele e o analógico continua no outro', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapa-'))
  const exe = join(dir, 't.exe')
  writeFileSync(join(dir, 't.cs'), TEST)
  execFileSync(compiler(), ['-nologo', `-out:${exe}`, join('bridge', 'Mapping.cs'), join(dir, 't.cs')])
  const stick = (...args) => run(exe, args.map(String))
  expect(existsSync(exe)).toBe(true)
  expect(stick(1, 0, 0)).toBe('0,32767')
  expect(stick(2 | 4, 0, 0)).toBe('-32768,-32768')
  expect(stick(8, 100, -200)).toBe('32767,-200')
  expect(stick(1, 100, -200)).toBe('100,32767')
  expect(stick(0, 100, -200)).toBe('100,-200')
  // os outros botões não mexem no analógico
  expect(stick(0x1000, 5, 6)).toBe('5,6')

  // fabricante em cada posição do XInput; -1 é vazia. Com dois controles, o 8BitDo (0x2DC8 = 11720)
  const pick = (list) => run(exe, ['pick', list])
  expect(pick('1118,11720,-1,-1')).toBe('1')
  // em XInput ele pode se apresentar como controle da Microsoft: aí vale o primeiro
  expect(pick('-1,1118,1118,-1')).toBe('1')
  expect(pick('-1,-1,-1,-1')).toBe('-1')
}, 60_000)
