# Linha do tempo, prévia, reflexo, drift e diário (0.20.0)

## Para quê

Editar macros vendo o tempo delas, conferir antes de gravar no controle, e guardar o que o app já mede
hoje e perde: o drift dos analógicos, o tempo de jogo e a bateria gasta.

## O que faz

### Linha do tempo das macros

- Os passos viram blocos lado a lado; a largura segue a duração. Passo muito curto tem uma largura
  mínima, para dar para clicar.
- Arrastar o bloco muda a ordem. Arrastar a borda direita muda a duração, de 10 em 10 ms.
- Clicar abre embaixo os mesmos controles de hoje (botões, duração, analógicos, duplicar, remover).
- Pelo teclado: Alt + setas move o bloco, Shift + setas muda 10 ms.
- Zoom: menos, mais e "Ajustar à tela". A lista atual continua, num botão ao lado; a escolha fica guardada.

### Prévia no desenho

- Botão **Ver prévia**: um desenho pequeno do controle aparece na aba e acende os botões e move os
  analógicos no ritmo da macro, com um marcador correndo na linha do tempo.
- Velocidade normal, 1/2 ou 1/4. Macro que repete continua até clicar em **Parar**.
- É só animação: nada é enviado ao controle nem ao jogo, e nada é gravado.

### Teste de reflexo

- Na aba Teste ao vivo: 5 rodadas. Depois de uma espera sorteada (1 a 3 s), um botão acende no desenho;
  a pessoa aperta e vê o tempo. No fim, média, melhor da vez e recorde.
- Apertar antes da hora repete a rodada. Botão errado conta como erro, e a rodada continua.
- O tempo inclui o atraso da tela e do controle, e a tela diz isso.

### Histórico de drift

- Cada "Medir parado" é guardado com data, os dois desvios e a zona morta gravada na hora.
- Gráfico e lista, com botão para apagar uma medição ruim.
- Zona morta maior que zero esconde o drift: essas medições aparecem marcadas e fora da linha.
- Analógico tocado durante a medição (desvio acima de 50%): avisa e não guarda.

### Diário de jogo

- Na aba Jogos: tempo total, últimos 7 dias, última vez e bateria gasta por jogo cadastrado.
- Conta enquanto o `.exe` está aberto e o app está na bandeja, mesmo sem controle.
- Bateria: soma das quedas durante o jogo. Sem leitura suficiente, ou com o cabo ligado, mostra "—".
- Jogo tirado da lista continua no diário.

## Fora do escopo

Prévia tocando no controle, linha do tempo com uma faixa por botão, desfazer (Ctrl+Z), diário de jogos
não cadastrados, e levar os históricos no backup.

## Caminhos considerados

| Parte | Escolhido | Descartado e por quê |
|---|---|---|
| Linha do tempo | uma faixa de blocos, um por passo | uma faixa por botão: o controle guarda passos, e editar por botão exigiria recortar passos escondido |
| Lista atual | fica como alternativa | tirar: 200 passos curtos são mais fáceis de ler em lista |
| Prévia | desenho próprio na aba | usar o desenho grande: ele mostra o que o controle manda de verdade, e misturar confundiria |
| Drift | `localStorage`, como as bibliotecas | arquivo pelo Electron: perderia o uso no navegador |
| Diário | arquivo do processo principal, `diario.json` | `localStorage`: com a janela fechada não há página para escrever |
