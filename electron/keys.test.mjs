// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compiler, run } from '../build/bridge.mjs'

// argumentos: a linha e depois quadros "ms.botões.lt.rt.lx.ly.rx.ry"; um argumento que começa com "teclas" recarrega.
// saída por quadro: "eventos;dx;dy;roda;pausado"
const TEST = `class T { static void Main(string[] a) {
  var k = new Keys();
  k.Load(a[0]);
  var events = new System.Collections.Generic.List<int>();
  for (var i = 1; i < a.Length; i++) {
    if (a[i].StartsWith("teclas")) { k.Load(a[i]); continue; }
    if (a[i].StartsWith("falhou")) { k.Retry(int.Parse(a[i].Substring(6))); continue; }
    var f = System.Array.ConvertAll(a[i].Split('.'), int.Parse);
    var p = new Pad { buttons = (ushort)f[1], lt = (byte)f[2], rt = (byte)f[3], lx = (short)f[4], ly = (short)f[5], rx = (short)f[6], ry = (short)f[7] };
    events.Clear();
    var o = k.Step(p, f[0], events);
    System.Console.Write(string.Join(",", events) + ";" + o.dx + ";" + o.dy + ";" + o.wheel + ";" + (k.Paused ? 1 : 0) + "|");
  }
} }`

const A = 0x1000
const B = 0x2000
const PAUSE = 0x30

const frame = ({ ms, b = 0, lt = 0, rt = 0, lx = 0, ly = 0, rx = 0, ry = 0 }) => [ms, b, lt, rt, lx, ly, rx, ry].join('.')

describe.skipIf(!compiler())('teclado e mouse na ponte', () => {
  let exe
  beforeAll(() => {
    const dir = mkdtempSync(join(tmpdir(), 'teclas-'))
    exe = join(dir, 't.exe')
    writeFileSync(join(dir, 't.cs'), TEST)
    execFileSync(compiler(), ['-nologo', `-out:${exe}`, join('bridge', 'Engine.cs'), join('bridge', 'Keys.cs'), join(dir, 't.cs')])
  })
  const play = (line, ...frames) => run(exe, [line, ...frames.map((f) => (typeof f === 'string' ? f : frame(f)))])
    .split('|').filter(Boolean).map((out) => {
      const [events, dx, dy, wheel, paused] = out.split(';')
      return { events: events ? events.split(',').map(Number) : [], dx: +dx, dy: +dy, wheel: +wheel, paused: paused === '1' }
    })
  const events = (...args) => play(...args).map((f) => f.events)
  // o mesmo estado a cada 10 ms
  const during = (from, to, state) => Array.from({ length: (to - from) / 10 + 1 }, (_, i) => ({ ms: from + i * 10, ...state }))
  const sum = (frames, key) => frames.reduce((total, f) => total + f[key], 0)

  it('aperta e solta com o botão', () => {
    expect(events('teclas 5 n n 4096:57', { ms: 0 }, { ms: 10, b: A }, { ms: 20, b: A }, { ms: 30 })).toEqual([[], [57], [], [-57]])
  })

  it('dois botões na mesma tecla: soltar um não solta', () => {
    expect(events('teclas 5 n n 4096:57,8192:57', { ms: 0 }, { ms: 10, b: A }, { ms: 20, b: A | B }, { ms: 30, b: B }, { ms: 40 }))
      .toEqual([[], [57], [], [], [-57]])
  })

  it('mapa novo solta a tecla, e o botão segurado só vale depois de solto', () => {
    expect(events('teclas 5 n n 4096:57', { ms: 0 }, { ms: 10, b: A }, 'teclas 5 n n 4096:28', { ms: 20, b: A }, { ms: 30, b: A }, { ms: 40 }, { ms: 50, b: A }))
      .toEqual([[], [57], [-57], [], [], [28]])
  })

  it('analógico como WASD, nas diagonais também', () => {
    expect(events('teclas 5 w n -', { ms: 0 }, { ms: 10, ly: 32767 }, { ms: 20, lx: 32767, ly: 32767 }, { ms: 30 }))
      .toEqual([[], [17], [32], [-17, -32]])
  })

  it('o desvio pequeno não anda o cursor; no fim do curso anda na velocidade', () => {
    const drift = play('teclas 5 m n -', ...during(0, 1000, { lx: 3000 }))
    expect(sum(drift, 'dx')).toBe(0)
    const right = sum(play('teclas 5 m n -', ...during(0, 1000, { lx: 32767 })), 'dx')
    expect(right).toBeGreaterThan(950)
    expect(right).toBeLessThan(1050)
    expect(sum(play('teclas 5 m n -', ...during(0, 1000, { ly: 32767 })), 'dy')).toBeLessThan(-950)
  })

  it('rolagem', () => {
    const wheel = sum(play('teclas 5 n s -', ...during(0, 1000, { ry: 32767 })), 'wheel')
    expect(wheel).toBeGreaterThan(1150)
    expect(wheel).toBeLessThan(1250)
  })

  it('Voltar + Início por 2 s pausam e retomam', () => {
    const line = `teclas 5 m n ${0x10}:28,4096:57`
    const out = play(line, { ms: 0 }, ...during(10, 2020, { b: PAUSE }), ...during(2030, 2100, { b: PAUSE | A, lx: 32767 }), { ms: 2110 },
      ...during(2120, 4130, { b: PAUSE }), { ms: 4140 }, { ms: 4150, b: A })
    const held = out.findIndex((f) => f.paused)
    expect(held).toBeGreaterThan(0)
    expect(out.slice(held).filter((f) => f.paused).flatMap((f) => f.events).filter((code) => code > 0)).toEqual([])
    expect(sum(out.filter((f) => f.paused), 'dx')).toBe(0)
    expect(out.at(-1)).toMatchObject({ paused: false, events: [57] })
  })

  it('Menos e Mais não disparam quando um chega ou sai antes do outro', () => {
    const line = 'teclas 5 n n 16:347,32:1'
    const out = events(line, { ms: 0 }, ...during(10, 40, { b: 0x20 }), ...during(50, 2100, { b: PAUSE }), ...during(2110, 2300, { b: 0x10 }), { ms: 2310 },
      ...during(2320, 2350, { b: 0x10 }), ...during(2360, 4420, { b: PAUSE }), ...during(4430, 4600, { b: 0x20 }), { ms: 4610 })
    expect(out.flat()).toEqual([])
  })

  it('Menos ou Mais sozinho: toque curto sai como toque, segurado fica apertado', () => {
    const line = 'teclas 5 n n 16:347'
    expect(events(line, { ms: 0 }, ...during(10, 40, { b: 0x10 }), ...during(50, 120, {})).flat()).toEqual([347, -347])
    const held = events(line, { ms: 0 }, ...during(10, 400, { b: 0x10 }), { ms: 410 })
    expect(held.flat()).toEqual([347, -347])
    expect(held.findIndex((f) => f.length > 0)).toBeLessThan(15)
  })

  it('soltura que o Windows recusou é repetida, menos se a tecla voltou a ser pedida', () => {
    expect(events('teclas 5 n n 4096:57', { ms: 0 }, { ms: 10, b: A }, { ms: 20 }, 'falhou57', { ms: 30 }, { ms: 40 })).toEqual([[], [57], [-57], [-57], []])
    expect(events('teclas 5 n n 4096:57', { ms: 0 }, { ms: 10, b: A }, { ms: 20 }, 'falhou57', { ms: 30, b: A }, { ms: 40, b: A })).toEqual([[], [57], [-57], [57], []])
  })

  it('o mesmo mapa de novo não solta nada', () => {
    expect(events('teclas 5 n n 4096:57', { ms: 0 }, { ms: 10, b: A }, 'teclas 5 n n 4096:57', { ms: 20, b: A })).toEqual([[], [57], []])
  })

  it('gatilho aperta acima de 30', () => {
    expect(events('teclas 5 n n 131072:513', { ms: 0 }, { ms: 10, rt: 20 }, { ms: 20, rt: 200 }, { ms: 30 })).toEqual([[], [], [513], [-513]])
  })
})
