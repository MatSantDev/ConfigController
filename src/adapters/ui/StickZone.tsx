// Um analógico com as faixas ignoradas, onde o controle real está (ponto vazado) e como o jogo recebe (cheio).
type Point = readonly [x: number, y: number]

const R = 46
const pct = (v: number) => Math.round(Math.abs(v) * 100)

// y para cima é positivo
const say = ([x, y]: Point) =>
  [pct(x) ? `${pct(x)}% ${x > 0 ? 'direita' : 'esquerda'}` : '', pct(y) ? `${pct(y)}% ${y > 0 ? 'cima' : 'baixo'}` : ''].filter(Boolean).join(', ') || 'parado'

export function StickZone({ real, game, x, y }: { real: Point; game: Point; x: number; y: number }) {
  return (
    <>
      <svg className="preview-stick" viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="outer" r={R} />
        {y > 0 && <rect className="zone" x={-R} y={(-y / 100) * R} width={2 * R} height={(2 * y * R) / 100} />}
        {x > 0 && <rect className="zone" x={(-x / 100) * R} y={-R} width={(2 * x * R) / 100} height={2 * R} />}
        <circle className="real" r={6} cx={real[0] * R} cy={-real[1] * R} />
        <circle className="live" r={4} cx={game[0] * R} cy={-game[1] * R} />
      </svg>
      <p className="live-value">{`Controle: ${say(real)} → Jogo: ${say(game)}`}</p>
    </>
  )
}
