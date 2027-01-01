# Controle como teclado e mouse

Desenho aprovado em 2027-01-01.

## Para quê

Usar o controle onde não há suporte a controle: jogos só de teclado e mouse e o próprio PC, de longe.

## O que a pessoa vê

- Em **Controle virtual**, a escolha do que o controle vira: **Xbox 360** (como hoje) ou **Teclado e
  mouse**. Nunca os dois juntos.
- No modo teclado e mouse:
  - cada botão, gatilho e direção do direcional vira uma tecla, um clique ou nada;
  - cada analógico move o mouse, rola a página, age como W A S D, como as setas, ou nada;
  - um ajuste de velocidade (1 a 10) vale para mouse e rolagem;
  - dois modelos que preenchem tudo e podem ser editados: **Área de trabalho** e **Jogo**;
  - as zonas mortas continuam; o turbo e as macros do app não aparecem e não valem.
- **Menos (−) + Mais (+)** segurados por 2 segundos pausam e retomam. A tela avisa quando está pausado.
- A escolha é salva no perfil, como os outros ajustes do controle virtual, e vale com o jogo aberto
  desde que a chave esteja ligada. Perfil salvo antes desta versão pede Xbox 360.

## Modelos

| | Área de trabalho | Jogo |
|---|---|---|
| Analógico esquerdo | mouse | W A S D |
| Analógico direito | rolagem | mouse |
| A / B | clique esquerdo / direito | Espaço / C |
| X / Y | Enter / Backspace | E / R |
| LB / RB | Alt / Tab | Q / F |
| LT / RT | Shift / Ctrl | clique direito / esquerdo |
| Direcional | setas | 1, 2, 3, 4 (cima, direita, baixo, esquerda) |
| Voltar / Início | Esc / Windows | Tab / Esc |
| L3 / R3 | nada / clique do meio | Shift / clique do meio |

## Limites, ditos na tela e no manual

Só com o app aberto e o controle em XInput. Jogos online podem proibir e punir. Programas abertos como
administrador não recebem os comandos. Os botões traseiros não aparecem separados. Não há teclado na
tela para escrever textos.

## Abordagens

1. **A ponte que já existe aperta as teclas pelo Windows (SendInput).** Escolhida: sem driver novo, já
   lê o controle a cada 4 ms e já desfaz tudo se o app cair. Não alcança programas de administrador.
2. **Driver de teclado e mouse (Interception e afins).** Alcança mais programas, mas é outra
   instalação, e anti-trapaça costuma barrar.
3. **Ler o controle no app (navegador) e apertar teclas de lá.** Perde precisão com a janela fechada e
   precisaria de um módulo nativo.

## Como funciona

- No modo teclado e mouse a ponte não cria o Xbox virtual, então o ViGEmBus não é exigido. O HidHide
  continua exigido: o controle real fica escondido para o jogo não receber o comando em dobro.
- Teclas vão por código de varredura, que os jogos leem.
- Trocar de modo reinicia a ponte.
- Tecla apertada é sempre solta ao pausar, desligar o controle, mudar o mapa, trocar de modo ou fechar.
- Analógico no mouse e na rolagem tem zona morta mínima de 10%, para o desvio não arrastar o cursor.
- Analógico como teclas aperta a partir de metade do curso, nas oito direções.

## Fora desta versão

Teclado na tela, combinações (Ctrl+C), teclas de mídia, segunda camada de botões, turbo e macros
neste modo.
