# Direcional como analógico esquerdo

## O que e por quê

Segurar o direcional deve mover o analógico esquerdo, e soltar deve parar, como num analógico de verdade.
O controle não faz isso sozinho sem perder o analógico: a única opção que segura, `swap_LS_dpad`, troca um
pelo outro, e macros só ligam/desligam ou tocam uma vez.

## O que a pessoa vê

Na categoria Analógicos, um cartão "Direcional como analógico":

```
Direcional como analógico esquerdo        [ desligado ]
Segure o direcional para mover o analógico. Funciona com o app aberto
(pode ficar na bandeja).
```

E um item marcável no menu da bandeja, com o mesmo nome.

Ligado:
- O jogo passa a receber um controle virtual do Xbox 360, cópia do controle real, em que o direcional move o
  analógico esquerdo.
- O direcional deixa de sair como direcional. As diagonais funcionam.
- Com o direcional solto, o analógico esquerdo real funciona normalmente. Apertado, o direcional manda no eixo
  dele (esquerda/direita ou cima/baixo) e o analógico continua mandando no outro.
- O controle real fica escondido dos jogos, para não haver comando duplicado.
- A vibração pedida pelo jogo é repassada ao controle real.

## Fora do escopo

- Escolher o analógico direito.
- Ligar sozinho por jogo (pode vir depois, na aba Jogos).
- Modos DInput, Switch e Android; Bluetooth.
- Instalar drivers pelo app.

## Regras

- Vem desligado. A escolha fica guardada no PC e volta a valer quando o app abre.
- Ao desligar, sair do app, ou o app cair, o controle real volta a aparecer para os jogos. O app também
  desfaz o esconderijo ao abrir, caso tenha sobrado de uma vez anterior. Deixar o controle sumido é a pior
  falha possível desta função.
- Sem ViGEmBus ou HidHide instalados, o cartão explica o que falta e abre a página oficial de cada um.
- Controle desligado ou fora do XInput: o cartão diz "esperando o controle" e nada fica escondido.
- Só existe no programa do Windows; no navegador o cartão não aparece.
- Não grava nada no controle.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| Trocar no controle (`swap_LS_dpad`) | já existe, sem programa aberto | perde o analógico esquerdo |
| Steam Input | nada a programar | só jogos da Steam; não confirmado |
| **Controle virtual no PC (escolhido)** | segura de verdade e mantém os dois analógicos | dois drivers e o app aberto |

Para a ponte em si:

| Caminho | A favor | Contra |
|---|---|---|
| **Programa auxiliar em C# (escolhido)** | XInput e a biblioteca .NET do ViGEm já provados no teste; compila com o `csc.exe` do Windows; roda separado da tela | mais um `.exe` no pacote; compilar contra a biblioteca `netstandard2.0` precisa ser conferido |
| `koffi` + `ViGEmClient.dll` no processo principal | um processo só | não testado; um erro derruba o app |
| `vigemclient` do npm | pronto para Node | módulo nativo para compilar, sem sinal de manutenção |

## Como funciona

- `bridge` (C#): lê o controle real por XInput, escreve no controle virtual a cada poucos milissegundos,
  repassa a vibração e cuida do HidHide (adiciona a si e ao app na lista liberada, esconde o controle,
  desfaz na saída). Termina sozinho quando a entrada padrão fecha, o que cobre a queda do app. Informa o
  estado (ligado, esperando, falta driver, erro) em linhas na saída padrão.
- `electron/`: um módulo que liga e desliga a ponte, guarda a escolha, e expõe o estado à tela e à bandeja.
- A tela só mostra o estado e o botão.

A leitura tem que ser por XInput: no teste, a API de gamepad do Electron numa janela escondida não viu o
controle.

## O que o teste já mostrou (30/12/2026)

- XInput leu o direcional com o teste em segundo plano.
- Com o ViGEmBus 1.22.0, o controle virtual recebeu as 8 direções do direcional no analógico esquerdo, lidas
  de volta por XInput.

## O que falta provar, antes de montar a tela

1. O HidHide esconde o controle em XInput de um jogo, e a ponte liberada continua lendo.
2. Um jogo real obedece ao controle virtual e o trata como o jogador 1. No teste, o painel `joy.cpl` não
   mostrou o movimento, sem causa conhecida.
3. A ponte não confunde o controle virtual com o real ao escolher o que ler.

Se o item 1 ou o 2 falhar, a função volta para discussão.

## Ressalvas

- O Home não chega pela leitura XInput comum, então pode não passar para o controle virtual.
- O ViGEmBus foi encerrado pelo autor em 2023; funciona, mas não recebe correções.
- Jogos com anti-trapaça podem recusar controle virtual.

## Testes

Automáticos para a conta direcional → eixos e para ligar/desligar (incluindo desfazer o esconderijo).
Manual, uma vez: os três itens da seção de provas, em um jogo.

## Aprovação e ajustes (30/12/2026)

Aprovado, com a implementação feita na nuvem. Duas mudanças em relação ao texto acima:

- Os comandos do HidHide ficam no processo principal (`electron/hidhide.mjs`, com testes). A ponte em C# só
  recebe a lista do que desfazer e desfaz se a entrada fechar.
- As provas 1 a 3 precisam do controle e do Windows, então ficaram para o teste manual antes de publicar. A
  função vem desligada.
