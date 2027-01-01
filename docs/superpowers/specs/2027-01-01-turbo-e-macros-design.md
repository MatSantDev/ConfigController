# Turbo e macros pelo app

## Intenção

O controle grava no máximo 4 macros por perfil e o turbo dele não deixa escolher a velocidade. Pelo controle
virtual o app pode fazer os dois sem esses limites, salvos no perfil e trocados junto com o jogo.

**Não é objetivo:** teclado e mouse (desenho próprio), gravar macro apertando ao vivo nesta tela, usar L4, R4,
PL e PR como gatilhos próprios (o XInput não os mostra), mudar as macros e o turbo gravados no controle.

## Caminhos considerados

1. **Na ponte (escolhido).** `bridge.exe` já lê o controle e escreve no virtual a cada 4 ms; o tempo fica
   preciso e não depende da janela. Custa código em C#.
2. **No processo do app.** Mais fácil de escrever, mas cada estado passaria pelo Node e o tempo dos passos
   ficaria irregular.
3. **Gravar no controle.** Não passa de 4 macros nem muda a velocidade do turbo.

## Comportamento

Vale só com o app aberto e o **Controle virtual** ligado.

**Turbo:** por botão (A, B, X, Y, LB, RB, LT, RT, L3, R3, −, +, direcionais), de 1 a 20 toques por segundo,
metade do tempo apertado. Só enquanto o botão é segurado.

**Macros:** cada uma tem nome (até 16 letras), gatilho, modo, intervalo entre repetições (0 a 65535 ms) e até
200 passos no mesmo formato das macros do controle.

- Gatilho: 1 ou 2 botões da lista acima. Enquanto a combinação está completa, esses botões não chegam ao
  jogo, e continuam escondidos até soltar cada um. O primeiro botão apertado de uma combinação chega ao jogo
  até o segundo ser apertado.
- Modo: **uma vez** (toca inteira, mesmo soltando), **enquanto segura** (repete; soltar interrompe na hora),
  **liga e desliga** (repete até apertar o gatilho de novo).
- Os botões do passo se somam aos que a pessoa aperta; um analógico fora do centro no passo manda no
  analógico, no centro deixa o da pessoa; LT e RT vão até o fim.
- Tudo para quando o controle desliga, o controle virtual desliga ou os ajustes mudam.

**Conflitos recusados ao salvar:** dois gatilhos iguais, um gatilho contido em outro (LB e LB+A), e botão com
turbo que também é gatilho. No máximo 50 macros.

## Onde fica

- Cartão **Turbo e macros** abaixo do Controle virtual, visível com ele ligado. Os passos usam o editor de
  lista que já existe; **Trazer da biblioteca** copia os passos de uma macro salva (é assim que se usa a
  gravação ao vivo, que continua na aba Macros).
- Os dois entram nos ajustes do controle virtual: salvos no app, no perfil da biblioteca e trocados com o jogo.
  Perfil salvo antes desta versão não mexe neles.
- O **Ver** da biblioteca lista turbos e macros.

## Riscos

- Jogos online podem proibir turbo e macros; a tela avisa.
- "Preencher apertando no controle" pode ler o controle virtual em vez do real; com macro tocando, o passo
  sairia com o que a macro manda. A tela para as macros enquanto captura.

## Decisões minhas, para conferir

Limites de 20 toques por segundo e 50 macros; combinação de no máximo 2 botões; **uma vez** não é
interrompida ao soltar.
