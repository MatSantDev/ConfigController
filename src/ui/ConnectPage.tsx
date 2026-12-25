import type { Controller } from './useController'

export function ConnectPage({ c }: { c: Controller }) {
  const supported = 'hid' in navigator
  return (
    <main>
      {!supported && <p className="aviso">Este navegador não permite acessar o controle. Use o Chrome ou o Edge.</p>}
      {c.loaded ? (
        <>
          <p>{c.demo ? 'Você está no modo demonstração.' : 'Controle conectado.'} Escolha uma aba para configurar.</p>
          <button type="button" className="secundario" disabled={c.busy} onClick={c.disconnect}>Desconectar</button>
        </>
      ) : (
        <>
          <p>Ligue o controle (cabo ou receptor 2.4G), clique em conectar e escolha o dispositivo da 8BitDo.</p>
          <p className="nota">Conectar só lê. Nada é gravado sem você clicar em salvar.</p>
          <div className="linha">
            <button type="button" className="acao" disabled={!supported || c.busy} onClick={c.connect}>Conectar controle</button>
            <button type="button" className="secundario" disabled={c.busy} onClick={c.connectDemo}>Ver em modo demonstração</button>
          </div>
        </>
      )}
      {c.status?.report && (
        <>
          <pre className="cartao">{c.status.report}</pre>
          <button type="button" className="secundario" onClick={() => navigator.clipboard.writeText(c.status!.report!)}>Copiar relatório</button>
        </>
      )}
    </main>
  )
}
