// Desenho de um analógico com o ponto onde ele está agora (-1 a 1). reach e dead vão de 0 a 100.
export function LiveStick({ x, y, reach = 100, dead = 0 }: { x: number; y: number; reach?: number; dead?: number }) {
  return (
    <>
      <svg className="preview-stick" viewBox="-50 -50 100 100" aria-hidden="true">
        <circle className="outer" r={46} />
        <circle className="reach" r={(reach * 46) / 100} />
        <circle className="dead" r={(dead * 46) / 100} />
        <circle className="live" r={5} cx={x * 46} cy={y * 46} />
      </svg>
      <p className="live-value">{`Agora: ${Math.round(Math.min(1, Math.hypot(x, y)) * 100)}%`}</p>
    </>
  )
}
