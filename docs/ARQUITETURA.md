# Arquitetura

## Pastas

| Pasta | O que tem |
|---|---|
| `src/domain` | regras puras: pacotes, registro de 1592 bytes, macros, validações. Sem React nem navegador |
| `src/application` | casos de uso: conversar com o controle (`link.ts`), ler, gravar, backup (`config-session.ts`) |
| `src/adapters` | WebHID, leitura do joystick e controle simulado (`demo.ts`) |
| `src/adapters/ui` | telas em React |
| `src/input` | leitura da Gamepad API e gravação de macro pelo controle |
| `src/hid` | relatório de diagnóstico do dispositivo |

Os testes ficam ao lado de cada arquivo (`*.test.ts`).

## Como o app fala com o controle

- Canal de configuração: interface HID do fabricante `2dc8`, página de uso
  `0xFF7A` (controle, `2dc8:310b`) ou `0xFFA0` (receptor, `2dc8:6013`).
- O seletor do navegador filtra só pelo fabricante; o app escolhe a interface
  certa. Um filtro mais estreito deixava a janela vazia no Windows.
- Botões ao vivo vêm da Gamepad API, que não informa Star, L4, R4, PL e PR.

## Regras de segurança (não quebrar)

- Nada é gravado sem confirmação na tela, exceto macros e restauração, que têm
  botão próprio.
- Antes da primeira gravação de cada conexão, o app baixa um backup.
- Depois de gravar, relê e compara.
- O registro só é alterado nos campos que mudaram, e o CRC é recalculado.
- **Macros só em modo XInput.** Em modo Switch a gravação corrompe os passos; no
  modo Android, uma das áreas guarda o pareamento Bluetooth.
- Ao gravar uma macro, a ordem é: esconder o registro antigo, gravar os passos,
  conferir e só então gravar o registro.
- Sem atualização de firmware nem pareamento de receptor.

## Limitações

- Configuração por Bluetooth: ninguém demonstrou que funciona.
- Receptor 2.4G em modo DInput não tem canal de configuração.
- Uma atualização de firmware da 8BitDo pode quebrar o protocolo.
