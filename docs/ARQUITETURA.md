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
| `electron` | a janela do programa de Windows e a escolha automática do controle |
| `build` | ícone do programa |

A versão mostrada na tela vem do `package.json`; o `vite.config.ts` grava ela e a
hora do build no app. A cada entrega, rodar `npm run dist` para atualizar o
`.exe`.

`index.html` (raiz) é o molde do Vite; `dist/index.html` é o app gerado.

Os testes ficam ao lado de cada arquivo (`*.test.ts`).

## Como o app fala com o controle

- Canal de configuração: interface HID do fabricante `2dc8`, página de uso
  `0xFF7A` (controle, `2dc8:310b`) ou `0xFFA0` (receptor, `2dc8:6013`).
- O seletor do navegador filtra só pelo fabricante; o app escolhe a interface
  certa. Um filtro mais estreito deixava a janela vazia no Windows.
- Botões ao vivo vêm da Gamepad API, que não informa Star, L4, R4, PL e PR.
- No modo DInput (`2dc8:6012`), `src/adapters/dinput.ts` lê os relatórios direto e
  mostra L4, R4, PL, PR e a bateria. Só escuta; nada é enviado.
- Tudo que envia ao controle passa por uma fila em `ConfigSession`: as respostas
  só se distinguem pelo número do comando.

## Regras de segurança (não quebrar)

- Controle já autorizado e ligado conecta sozinho (`openKnown`, em `wiring.ts`);
  depois de desconectar, só volta se o controle for desligado e ligado.
- Controle desligado ou tirado volta para a tela inicial (`present`, em
  `wiring.ts`).
- Do turbo só chega a saída enviada, nunca o botão físico (`turboSources`).
- O LED 0 de cada analógico fica embaixo (`ledArcStart`), conferido no controle.
- As edições ficam só na tela até a gravação. O turbo não está na
  configuração: o app só percebe os apertos repetidos (`src/domain/turbo.ts`).
- Nada é gravado sem confirmação na tela, exceto macros e restauração, que têm
  botão próprio, e o salvamento automático, que vem desligado.
- Antes de gravar o registro, o app relê o perfil ativo para não desfazer uma
  troca feita no botão do controle.
- Antes da primeira gravação de cada conexão, o app baixa um backup. No `.exe` ele
  vai direto para Downloads (`electron/main.mjs`), com nome que nunca sobrescreve
  outro.
- A restauração confere todas as macros do arquivo antes de gravar qualquer coisa.
  `macros: null` no backup quer dizer "não mexer nas macros"; lista vazia manda
  apagar.
- Depois de um pedido repetido por falta de resposta, o app espera a resposta
  atrasada passar antes do próximo pedaço (`transfer`, em `link.ts`).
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
