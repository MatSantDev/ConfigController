// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compiler, run } from '../build/bridge.mjs'

// argumentos: a linha e depois quadros "ms.botões.lt.rt.lx.ly"; "!" na frente reinicia antes do quadro
const TEST = `class T { static void Main(string[] a) {
  var e = new Engine();
  e.Load(a[0]);
  for (var i = 1; i < a.Length; i++) {
    var text = a[i];
    if (text[0] == '!') { e.Reset(); text = text.Substring(1); }
    var f = System.Array.ConvertAll(text.Split('.'), int.Parse);
    var p = new Pad { buttons = (ushort)f[1], lt = (byte)f[2], rt = (byte)f[3], lx = (short)f[4], ly = (short)f[5] };
    e.Filter(ref p, f[0]);
    e.Overlay(ref p, f[0]);
    System.Console.Write(p.buttons + "." + p.lt + "." + p.rt + "." + p.lx + "." + p.ly + " ");
  }
} }`

const A = 0x1000
const B = 0x2000
const LB = 0x100

describe.skipIf(!compiler())('turbo e macros na ponte', () => {
  let exe
  beforeAll(() => {
    const dir = mkdtempSync(join(tmpdir(), 'motor-'))
    exe = join(dir, 't.exe')
    writeFileSync(join(dir, 't.cs'), TEST)
    execFileSync(compiler(), ['-nologo', `-out:${exe}`, join('bridge', 'Engine.cs'), join(dir, 't.cs')])
  })
  // quadro: [ms, botões, lt, rt, lx, ly]; devolve só os botões, ou tudo
  const play = (line, ...frames) => run(exe, [line, ...frames.map(([ms, b = 0, lt = 0, rt = 0, lx = 0, ly = 0, reset]) => `${reset ? '!' : ''}${ms}.${b}.${lt}.${rt}.${lx}.${ly}`)])
    .trim().split(' ').map((f) => f.split('.').map(Number))
  const buttons = (...args) => play(...args).map((f) => f[0])
  const press = (mode, trigger = LB, interval = 0) => `extras - ${trigger}:${mode}:${interval}:100.${A}.127.127.127.127;100.${B}.127.127.127.127`

  it('turbo: metade do tempo apertado, só enquanto segura', () => {
    expect(buttons(`extras ${A}:10 -`, [0, A], [40, A], [60, A], [100, A], [130, 0], [160, A])).toEqual([A, A, 0, A, 0, A])
  })

  it('uma vez toca inteira mesmo soltando, e não recomeça sozinha', () => {
    expect(buttons(press('o'), [0, 0], [10, LB], [20, 0], [110, 0], [209, 0], [210, 0])).toEqual([0, A, A, B, B, 0])
  })

  it('enquanto segura repete e para ao soltar', () => {
    expect(buttons(press('h'), [0, 0], [10, LB], [110, LB], [210, LB], [220, 0])).toEqual([0, A, B, A, 0])
  })

  it('liga e desliga', () => {
    expect(buttons(press('t'), [0, 0], [10, LB], [20, 0], [210, 0], [220, LB], [230, 0])).toEqual([0, A, A, A, 0, 0])
  })

  it('o gatilho fica escondido até soltar cada botão', () => {
    expect(buttons(press('o', LB | B, 0), [0, 0], [10, LB], [20, LB | B], [500, LB | B], [510, B], [520, 0], [530, B])).toEqual([0, LB, A, 0, 0, 0, B])
  })

  it('analógico no centro deixa o real; fora do centro manda, com cima positivo; LT e RT vão até o fim', () => {
    const line = `extras - ${LB}:o:0:100.${0x30000}.255.0.127.127;100.0.127.127.127.255`
    const out = play(line, [0, 0, 0, 0, 500, 600], [10, LB, 0, 0, 500, 600], [110, 0, 0, 0, 500, 600])
    expect(out[1]).toEqual([0, 255, 255, 32767, 32767])
    expect(out[2]).toEqual([0, 0, 0, 500, 600])
  })

  it('o gatilho pode ser o LT', () => {
    expect(play(press('o', 0x10000), [0, 0], [10, 0, 200])[1]).toEqual([A, 0, 0, 0, 0])
  })

  it('passos de 0 ms não travam, e reiniciar solta tudo sem redisparar com o botão segurado', () => {
    expect(buttons(`extras - ${LB}:h:0:0.${A}.127.127.127.127`, [0, 0], [10, LB], [20, LB])).toEqual([0, 0, 0])
    expect(buttons(press('t'), [0, 0], [10, LB], [20, LB, 0, 0, 0, 0, true], [30, LB])).toEqual([0, A, 0, 0])
  })

  it('linha vazia não muda nada', () => {
    expect(buttons('extras - -', [0, A | LB])).toEqual([A | LB])
  })
})
