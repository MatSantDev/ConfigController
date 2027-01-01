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
| `bridge` | ponte em C# do controle real para o virtual (ViGEm) |
| `build` | ícone do programa e a compilação da ponte |

A versão mostrada na tela vem do `package.json`; o `vite.config.ts` grava ela e a
hora do build no app. A cada entrega, rodar `npm run dist` para atualizar o
`.exe`.

O `dist` gera só o instalador, com `compression=store` (mais rápido e do mesmo tamanho).

A aba de macros se ajusta à largura do próprio quadro (container query em
`styles/macros.css`), então vale para o layout lado a lado e a janela
pequena. Os passos têm duas vistas sobre a mesma lista: `Timeline.tsx` (blocos; contas em
`src/domain/timeline.ts`) e `MacroSteps.tsx` (lista). `StepEditor.tsx` é o passo aberto, igual nas duas.
O arrasto fica só na tela até soltar. A prévia (`MacroPreview.tsx`, regras em `macro-preview.ts`) move o
marcador da linha do tempo direto no elemento, sem redesenhar os blocos a cada quadro.

A bandeja guarda cada leitura de bateria em `bateria.json` (`electron/battery-history.mjs`): trechos no
mesmo nível, 30 dias. O controle não diz se está carregando, então subir é carga e descer é uso. A
estimativa usa o ritmo do último uso longo o bastante; a tela pede tudo por `window.desktop.battery`.

"Iniciar com o Windows" (`electron/startup.mjs`) usa a lista de inicialização do usuário e abre o app com
`--na-bandeja`, sem janela. O desinstalador apaga a entrada (`build/installer.nsh`).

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
  vai direto para `backups` dentro dos dados do app (`electron/backups.mjs`), com nome que nunca sobrescreve
  outro.
- Turbo e macros do app fazem parte dos ajustes do controle virtual (`domain/virtual.ts`). O app os manda à
  ponte numa linha de texto (`electron/bridge-extras.mjs`) e `bridge/Engine.cs` os aplica ao que foi lido do
  controle: os gatilhos e o turbo antes da zona morta, a saída das macros por último.
- Copiar ou aplicar um perfil com macros grava junto, na mesma revisão: o plano leva
  `macros`, conferidas todas antes, e `replaceMacros` (o mesmo da restauração) troca as
  do destino. Origem sem macros não apaga as do destino.
- As bibliotecas ficam no `localStorage` (`library-store.ts`) e vão no backup em
  `bibliotecas`. Juntar nunca substitui um item que já existe no PC.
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

## Perfil por jogo

A tela guarda a lista de jogos (`biblioteca-jogos`) e manda só os nomes dos `.exe` ao processo principal
(`electron/preload.cjs`). `electron/games.mjs` consulta os processos a cada 5 s e pede a gravação à janela
aberta ou, sem ela, a uma janela oculta (`?jogo`). Quem grava é `ConfigSession.applyGameProfile`, a única
escrita que troca o perfil ativo de propósito.
Fechado o jogo, `restoreSlot` devolve o perfil anterior, se ninguém tiver trocado no botão.
`electron/scan.mjs` acha os jogos pelos registros de cada loja (Steam, Epic, GOG) ou numa pasta, sem
varrer o disco; a aba Jogos pede isso por `window.desktop`.

O diário (`electron/play-log.mjs`) aproveita a mesma volta de 5 s e guarda as últimas 3000 sessões em
`diario.json`. Mais de 2 min sem ver o jogo (PC suspenso, app fechado) abre outra sessão. A bateria vem do histórico da
bandeja e só vale com 20 min de leituras seguidas, sem carga no meio, e conta só o tempo com leitura. Pelo receptor 2.4G (`6013`) a bandeja não lê
a bateria, então nesse modo a coluna pode ficar em "—".

## Direcional como analógico

`bridge/Bridge.cs` lê o controle por XInput, escreve num Xbox 360 virtual e devolve a vibração. Ela é
compilada por `npm run bridge` com o `csc.exe` do Windows (**só C# 5**) e vai para o instalador em
`resources/bridge`. `electron/dpad-stick.mjs` conversa com ela por linhas e manda o `hidhide.mjs` esconder o
controle real só enquanto o virtual existe.

O virtual nasce antes de o real ser escolhido, porque o jogo trata como jogador 1 quem chegou primeiro ao
XInput, e esconder o real não libera o lugar dele. Com o controle já ligado, o cartão pede para religá-lo.
Desligado depois de um tempo de uso, ele continua escondido até a função ser desligada ou o app sair, para
voltar sem o jogo vê-lo.

O controle não pode sumir: o que foi escondido é anotado antes em `escondido.json`; a ponte desfaz sozinha se
a entrada dela fechar; o app desfaz ao sair e ao abrir; e uma entrada `RunOnce` desliga o esconderijo no
próximo login se o PC tiver desligado no meio. Só se desfaz o que o app pôs.

Com o virtual ligado, `lx`, `ly`, `rx` e `ry` (0 a 50%) são a zona morta de cada eixo, feita na ponte
(`Mapping.Axis`; a mesma conta está em `src/domain/virtual.ts` para o desenho). Mudam sem reconectar. O
`SavedProfile.virtual` leva os ajustes; o do jogo aberto vale por cima, só na memória. A ponte informa a
posição do controle real em linhas `eixos`, porque o navegador pode estar lendo o virtual.

## Teclado e mouse

Com `mode: 'keys'` a ponte sobe com o argumento `teclas` e não cria o virtual (o ViGEmBus não é exigido; o
HidHide sim). O mapa vai numa linha `teclas`; `bridge/Keys.cs`, que não conhece o Windows e é testada à
parte, decide o que apertar, e `Bridge.cs` envia com `SendInput`, pelo código de varredura. Trocar de modo
reinicia a ponte: a antiga recebe `limpo`, para não mostrar o controle depois que a nova já escondeu, e a nova só
nasce quando a antiga sai, para o virtual dela não ser tomado pelo controle real. Soltura que o Windows recusa
(tela de permissão, PC bloqueado) é repetida. Menos e Mais sozinhos valem depois de 100 ms, para o atalho não
disparar as teclas deles.
Toda tecla apertada é solta ao pausar, mudar o mapa, perder o controle ou sair. Se o processo da ponte for
morto à força, uma tecla pode ficar apertada até ser apertada de novo no teclado.

## Dados guardados na tela

`historico-drift` (até 200 medições), `reflexo-recorde` e `macro-vista` ficam no `localStorage` deste PC e não
entram no backup. Um histórico ilegível é copiado para `historico-drift-ilegivel` antes de recomeçar.

## Limitações

- Direções de analógico em botões (`0x080000xx`): os códigos vêm da tabela do app
  oficial, mas com D-pad para cima → analógico direito para cima o controle real não
  mandou nada. Por macro funciona, então `src/domain/stick-macro.ts` grava uma macro de
  um passo, reconhecida depois pelo nome (`RS cima`), e tira o código do mapeamento.
- Macros: 4 por perfil, espaço fixo no registro. `cycles_num` 0 e
  `0xffffffff` fazem o mesmo: repetir até apertar de novo (conferido no controle). Não se
  conhece um modo "enquanto segurar".
- "Enquanto segurar", testado no controle real (firmware 1.06, 25/12/2026): os códigos de
  direção do HitBox e os `0x080000xx` não mandam nada, nem em L4, R4, PL e PR; `special_flag`
  0, 1, 2, 3, 4, 6, 8, 16, 128 e 255 continuam tocando depois de soltar. Só `swap_LS_dpad`
  segura: o D-pad move o LS. Botão mapeado para uma direção sai como D-pad mesmo com a troca.
- D-pad e LS juntos: só se conhece o bit que troca um pelo outro (`0x100`).
- Configuração por Bluetooth: ninguém demonstrou que funciona.
- Receptor 2.4G em modo DInput não tem canal de configuração.
- Uma atualização de firmware da 8BitDo pode quebrar o protocolo.
