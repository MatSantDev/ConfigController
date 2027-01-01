# ConfigController — configurador do 8BitDo Ultimate 2

Configurador em português para o controle 8BitDo Ultimate 2 Wireless, para usar
no lugar do 8BitDo Ultimate Software V2. É um programa de Windows (Electron) que
conversa com o controle por WebHID. Projeto pessoal, não oficial e sem ligação
com a 8BitDo.

A interface e a comunicação com o controle vêm do projeto
[8bitdo-ultimate2-linux](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux),
de Miguel Sanz (licença MIT). Detalhes em [ORIGEM.md](ORIGEM.md).

Versão atual: **0.23.0**. Ela aparece no canto de baixo da tela, junto com a data
e a hora do build.

## Situação

| Parte | Situação |
|---|---|
| Teste ao vivo dos botões | **testado no controle real, no Windows** (na versão anterior da tela) |
| Manual | pronto |
| Conectar e ler a configuração | **funcionou no controle real pelo Edge**; não confirmado no `.exe` |
| Gravar botões, sticks, gatilhos, vibração, luzes, giroscópio | testado só com o controle simulado |
| Macros e backup/restauração | testado só com o controle simulado |
| Combos, luzes LED por LED, salvar automaticamente, perfil ativo | testado só com o controle simulado |
| Botão movendo um analógico | o código direto **não funcionou no controle real**; por macro **funcionou** (feita à mão no D-pad para cima). A criação automática foi testada só com o controle simulado |
| Teste de vibração, aviso de turbo | **nunca testado em controle real** |
| Bateria, cor da edição e botões extras no modo DInput | **nunca testado em controle real** |
| Direcional como analógico | **funcionou no Rocket League** |
| Zona morta por eixo do controle virtual, e ajustes no perfil | **funcionou no controle real** |
| Controle como teclado e mouse | o envio de teclas e do mouse foi conferido no Windows; **nunca testado com o controle real** |
| Perfil por jogo | a troca do perfil ativo e a gravação com um jogo aberto **funcionaram no controle real** (cabo); a aba Jogos e a vigia pela bandeja só têm testes automáticos |

Baixe um backup (aba Perfis) antes de gravar qualquer coisa. O protocolo não é
oficial. Antes da primeira gravação de cada conexão o app também salva um
`backup-ultimate2-antes-de-gravar.json`; no `.exe` ele vai, sem perguntar, para a pasta
`%APPDATA%\configcontroller\backups` (menu da bandeja, **Abrir pasta dos backups**), que guarda os 10 mais novos.
Os automáticos antigos de Downloads vão para a lixeira na primeira vez que esta versão abre.

## O que ele faz

- Remapeia os botões, inclusive L4, R4, PL e PR, com combos como `A+B`
- Analógicos, gatilhos, vibração, giroscópio
- Luzes: tema, cores, cada um dos 24 LEDs, em
  um círculo por analógico, e prévia animada no desenho
- Botão como direção de analógico: ao escolher, o app grava uma macro pronta (usa 1 das 4 do perfil)
- Biblioteca de macros no PC: salvar com nome, usar em qualquer perfil, exportar e importar
- Macros (4 por perfil, limite do controle): tocar N vezes ou liga/desliga;
  gravar jogando, capturar, reordenar e duplicar passos
- **Linha do tempo das macros**: cada passo é um bloco com o tamanho da duração. Arraste o bloco para mudar
  a ordem e a borda direita para mudar o tempo (no teclado, Alt e Shift + setas). A lista continua disponível
- **Prévia da macro no desenho**: acende os botões no tempo certo, em velocidade normal, 1/2 ou 1/4, sem
  enviar nada ao controle
- Clique em um botão, analógico, gatilho ou anel de LED do desenho para abrir o ajuste dele
- Três perfis, com indicação do que está ativo no controle, e cópia dos ajustes de um para outro
- Biblioteca de perfis no PC: salvar com nome, aplicar em qualquer perfil, exportar e importar. A tela
  avisa quando a cópia salva ficou diferente do perfil, para atualizar.
  Copiar ou salvar um perfil leva as macros junto (dá para desligar)
- Aba Teste ao vivo com checagem de todos os botões: marca os já testados e conta os toques
- Bateria: estimativa de quanto falta, gráfico de 24 h e 7 dias, usos recentes e aviso de carga
  completa. O controle só informa a porcentagem, e o registro depende do app aberto na bandeja
- Ícone na bandeja com a bateria e aviso abaixo de 20%. Fechar a janela deixa o app lá, gastando
  pouco (dá para desligar no menu do ícone). Para encerrar, use "Sair"
- **Iniciar com o Windows**, no menu do ícone da bandeja (vem desligado): abre no login sem mostrar a janela
- Backup e restauração (`.json` deste app ou `.bin` do `u2ctl`). O `.json` traz também as
  bibliotecas; ao restaurar, só entram os itens que faltam neste PC
- Aviso antes de sair de uma macro editada e não gravada
- Salvamento automático opcional
- Teste ao vivo, com L4, R4, PL e PR pelo receptor em modo DInput
- Teste dos analógicos: drift parado, zona morta sugerida e alcance da volta
- **Histórico de drift**: cada medição fica guardada com a data. O gráfico só usa as feitas com zona morta 0,
  porque a zona morta esconde o drift
- **Teste de reflexo**: 5 rodadas apertando o botão que acende, com média e recorde. O tempo inclui o atraso
  da tela e do controle
- **Diário de jogo**, na aba Jogos: tempo por jogo em 7 dias e no total, e bateria gasta por hora quando
  há leituras suficientes. Só conta com o app na bandeja. Pelo receptor 2.4G a bandeja pode não ler a bateria,
  e a coluna fica em "—"
- Barra de alterações com **Descartar** e **Revisar e gravar**, e a lista do que vai mudar, em português, antes de escrever no
  controle
- Valores ao vivo dos analógicos e gatilhos na própria tela de ajuste
- Teste de vibração e botão para voltar cada categoria ao padrão
- Marca na lista o botão que está em turbo, depois de segurado uma vez (se dois
  botões mandam a mesma saída, pergunta qual foi), e indicação de macro ativa em cada botão
- Controle desenhado ao lado dos ajustes em janelas com pelo menos 1100 px de largura
- Abas **Perfis** (cópia, biblioteca e backup) e **Controle virtual** (direcional e zona morta, turbo e macros do app)
- Indicação do modo (XInput ou DInput) no topo
- **Ver** na biblioteca de perfis: mostra botões trocados, analógicos, gatilhos, vibração, giroscópio, luzes,
  macros e controle virtual antes de aplicar
- **Aviso de bateria ao abrir o jogo**: se a carga não deve dar para uma sessão como as do diário (ou está em
  20% ou menos). Depende de a bandeja ler a bateria, o que pelo receptor 2.4G pode não acontecer
- **Turbo e macros pelo app** (com o controle virtual): turbo de 1 a 20 toques por segundo por botão e até 50
  macros, disparadas por 1 ou 2 botões (uma vez, enquanto segura, ou liga e desliga), salvas no perfil. L4, R4, PL e PR não servem de gatilho; jogos online podem proibir
- **Controle como teclado e mouse** (em vez do Xbox 360 virtual): cada botão vira uma tecla ou um clique, cada
  analógico move o mouse, rola, ou age como W A S D ou setas, com dois modelos prontos. Menos + Mais por 2 s
  pausam. Precisa só do HidHide. Programas de administrador não recebem os comandos; jogos online podem proibir
- **Zona morta horizontal e vertical** (só com o controle virtual): de 0 a 50% por eixo e por analógico, com
  desenho ao vivo de onde o controle está e de como o jogo recebe. A biblioteca de perfis guarda esses ajustes,
  e o perfil do jogo os aplica
- **Direcional como analógico esquerdo** (em Analógicos e no menu da bandeja, só no programa do Windows,
  vem desligado): segurar o direcional move o analógico, pelo modo XInput e com o app aberto. Precisa do
  [ViGEmBus](https://github.com/nefarius/ViGEmBus/releases/latest) e do
  [HidHide](https://github.com/nefarius/HidHide/releases/latest)
- Manual do controle, com o que cada botão faz
- Perfil por jogo (aba **Jogos**, só no programa do Windows): ao abrir um `.exe` da lista, grava o perfil
  escolhido no **Perfil 3**, que passa a ser o ativo. O que estiver no Perfil 3 é substituído, e o app
  precisa estar aberto na bandeja. Fechado o jogo, volta o perfil que estava ativo
- Busca dos jogos instalados pela Steam, Epic e GOG, ou dentro de uma pasta escolhida

Não faz: atualizar firmware, parear receptor, outros modelos de controle, macros
fora do modo XInput e interface em inglês. Também não liga nem desliga o turbo
(é uma função do próprio controle) e não tem zona morta separada para horizontal
e vertical (o controle guarda um início e um fim por analógico). O controle só
sabe trocar o D-pad com o analógico esquerdo; usar os dois juntos depende de macros.

## Instalar

| Arquivo | Para quê |
|---|---|
| `ConfiguradorUltimate2-Instalador.exe` | instala no seu usuário, sem pedir administrador, e **se atualiza sozinho** |

O instalador não tem assinatura digital, então o Windows avisa antes de abrir. O
app procura atualização ao abrir e a cada 6 horas, baixa sozinha e
instala ao sair (ou na hora, pelo menu do ícone na bandeja).

### Publicar uma versão

1. Suba o número em `package.json` e rode `npm run dist`.
2. No GitHub, crie uma release com a tag `v` + número (ex.: `v0.10.0`).
3. Anexe de `release/`: o instalador, o
   `ConfiguradorUltimate2-Instalador.exe.blockmap` e o `latest.yml`. Sem o
   `latest.yml` ninguém recebe a atualização.
4. Publique (rascunho e pré-release não contam).

## A tela em branco do `index.html`

O `index.html` da raiz é o molde que o Vite usa para montar o app; o navegador
não executa o código-fonte direto. O app pronto é o `dist/index.html`.

## Usar

Abra `dist/index.html` com dois cliques no Chrome ou Edge. Se a pasta `dist`
não existir, gere-a (abaixo).

1. Ligue o controle no cabo ou no receptor 2.4G, em modo XInput.
2. Feche o Ultimate Software V2.
3. Clique em **Conectar controle** e escolha o 8BitDo na janela. Depois disso o
   app conecta sozinho quando o controle é ligado.

Se não conectar com o arquivo aberto direto (`file://`), use `npm run dev`. Se a
conexão falhar, a tela mostra um relatório do dispositivo: ele diz o que o
Windows está entregando ao navegador.

## Programa de Windows

```powershell
npm run dist
```

Gera em `release/` o instalador. O programa abre sem
navegador. O app conecta sozinho quando o controle está ligado. Para abrir sem
gerar o `.exe`, use `npm run app`.

O ícone é o `build/icon.svg`; depois de mudá-lo, rode
`npx electron build/make-icon.mjs`.

## Desenvolver no Windows

1. Instale o [Node.js LTS](https://nodejs.org) (versão 24.15 ou mais nova) e, se
   quiser o histórico, o [Git](https://git-scm.com).
2. Abra o PowerShell na pasta do projeto.

```powershell
npm install
```

```powershell
npm test
```

```powershell
npm run dev
```

`npm run dev` abre o app em um endereço local que atualiza sozinho a cada
mudança. Para gerar o arquivo único em `dist/index.html`:

```powershell
npm run build
```

Não copie a pasta `node_modules` entre Linux e Windows: apague-a e rode
`npm install` de novo.

## Documentação

- [Como o código está organizado](docs/ARQUITETURA.md)
- [Ideias para depois](docs/PLANEJAMENTO.md)
- [Design original](docs/superpowers/specs/2026-12-25-configurador-ultimate2-design.md)
- [Protocolo do controle](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux/blob/main/docs/PROTOCOL.md) (projeto de origem)
