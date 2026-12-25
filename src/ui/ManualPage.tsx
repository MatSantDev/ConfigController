import { MANUAL } from './manual'

export function ManualPage() {
  return (
    <main className="manual">
      {MANUAL.map((secao) => (
        <section key={secao.id} className="cartao">
          <h2>{secao.titulo}</h2>
          <ul>
            {secao.itens.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="nota">
        Resumo escrito para este app a partir do{' '}
        <a href="https://download.8bitdo.com/Manual/Controller/Ultimate/Ultimate-2-Wireless-Controller-EN.pdf" target="_blank" rel="noreferrer">manual oficial</a>{' '}
        e das{' '}
        <a href="https://support.8bitdo.com/faq/ultimate-2-wireless-controller.html" target="_blank" rel="noreferrer">perguntas frequentes da 8BitDo</a>.
      </p>
    </main>
  )
}
