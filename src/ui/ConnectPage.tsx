import { useState } from 'react'
import { diagnose, type HidLike, type Veredito } from '../hid/diagnose'

interface Hid {
  requestDevice(options: { filters: { vendorId: number }[] }): Promise<(HidLike & { open(): Promise<void>; close(): Promise<void> })[]>
}

const MENSAGENS: Record<Veredito, string> = {
  ok: 'O canal de configuração foi encontrado.',
  receptor: 'Só o receptor apareceu. Ligue o controle (botão Home) e procure de novo.',
  'sem-canal': 'O controle apareceu, mas sem um canal de configuração conhecido. Copie o relatório abaixo.',
  nenhum: 'Nenhum dispositivo foi escolhido. Se a janela estava vazia, confira se o controle está ligado, no cabo ou no receptor 2.4G.',
}

export function ConnectPage() {
  const [result, setResult] = useState<{ mensagem: string; relatorio: string } | null>(null)
  const hid = (navigator as Navigator & { hid?: Hid }).hid

  async function search() {
    try {
      const devices = await hid!.requestDevice({ filters: [{ vendorId: 0x2dc8 }] })
      const { veredito, relatorio } = diagnose(devices)
      const abertura: string[] = []
      for (const device of devices) {
        try {
          await device.open()
          await device.close()
          abertura.push('abrir: ok')
        } catch (error) {
          abertura.push(`abrir: falhou (${String(error)})`)
        }
      }
      setResult({ mensagem: MENSAGENS[veredito], relatorio: [relatorio, ...abertura].filter(Boolean).join('\n') })
    } catch (error) {
      setResult({ mensagem: 'O navegador não deixou procurar o controle.', relatorio: String(error) })
    }
  }

  if (!hid) {
    return (
      <main>
        <p className="aviso">Este navegador não permite acessar o controle. Use o Chrome ou o Edge.</p>
      </main>
    )
  }

  return (
    <main>
      <p>Esta busca só identifica o controle. Nada é enviado nem gravado nele.</p>
      <p>Ligue o controle, clique em procurar e escolha o dispositivo da 8BitDo na janela do navegador.</p>
      <button className="acao" onClick={search}>Procurar controle</button>
      {result && (
        <>
          <p className="aviso">{result.mensagem}</p>
          {result.relatorio && (
            <>
              <pre className="cartao">{result.relatorio}</pre>
              <button className="acao" onClick={() => navigator.clipboard.writeText(result.relatorio)}>Copiar relatório</button>
            </>
          )}
        </>
      )}
    </main>
  )
}
