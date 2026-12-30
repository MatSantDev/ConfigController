# Controle virtual no perfil e zona morta por eixo

## O que e por quê

O direcional como analógico funcionou no Rocket League. Faltam duas coisas: o ajuste acompanhar o perfil (e
o jogo), e poder andar reto no analógico, ignorando um pequeno desvio para o outro lado.

## O que a pessoa vê

Na categoria Analógicos, o cartão passa a ser o do controle virtual:

```
Controle virtual                                   [ ligado ]

  [x] Direcional como analógico esquerdo

  Analógico esquerdo
    Andando para os lados, ignorar cima/baixo até   ---o------  15%
    Andando para cima/baixo, ignorar os lados até   --o-------  10%
  Analógico direito
    Andando para os lados, ignorar cima/baixo até   o---------   0%
    Andando para cima/baixo, ignorar os lados até   o---------   0%
```

- "Controle virtual" é a chave de hoje, a única que exige religar o controle. O direcional vira uma caixa
  dentro dele, e o item da bandeja acompanha a chave.
- O direcional e as zonas mortas mudam na hora, com o jogo aberto.
- Salvar um perfil na biblioteca, com o controle virtual ligado, guarda o direcional e as quatro zonas mortas
  junto. Com ele desligado, ou no navegador, fica o que a cópia já tinha. Atualizar a cópia e o
  aviso de "cópia diferente" passam a considerá-los.

Cada analógico tem um desenho ao vivo: as duas faixas ignoradas, um ponto vazado onde o controle real está e
um ponto cheio onde o jogo o recebe, com os valores embaixo. As faixas mudam de tamanho ao arrastar.

## Regras

- **Zona morta por eixo:** o desvio abaixo do limite vira zero; acima dele, cresce de 0 até o máximo, sem
  salto. Vai de 0 a 50%, de 1 em 1. Vale sobre o que o controle já entrega (a zona morta gravada nele
  continua valendo). Perto do centro os dois limites se somam numa cruz.
- O direcional apertado não passa pela zona morta: ele manda 100% no eixo dele.
- **Perfil por jogo:** ao abrir o jogo, valem os ajustes do perfil dele; ao fechar todos, voltam os de antes.
  Perfil sem esses ajustes (salvo antes desta versão) não muda nada.
- O perfil nunca liga nem desliga o "Controle virtual": isso exigiria religar o controle no meio do jogo. Se
  o perfil pede algum ajuste com a chave desligada, o app avisa uma vez.
- Aplicar um perfil da biblioteca pela tela também aplica os ajustes dele.
- Backup, exportar e importar levam os ajustes junto. Valor fora da faixa recusa o arquivo.
- Os três perfis guardados no controle não têm lugar para isso: trocar de perfil pelo botão do controle não
  muda os ajustes do app.

## Caminhos considerados

| Onde guardar o ajuste | A favor | Contra |
|---|---|---|
| **No perfil da biblioteca (escolhido)** | é o "perfil" que o jogo já usa; vai no backup | não segue o botão de perfil do controle |
| Em cada jogo, na aba Jogos | mais simples | não fica salvo no perfil |
| Um por perfil 1, 2 e 3 do controle | segue o botão | o app teria que vigiar o controle o tempo todo |

## Como funciona

- `Mapping.cs` ganha a zona morta por eixo; a ponte recebe os ajustes por uma linha na entrada
  (`ajuste <direcional> <ev> <eh> <dv> <dh>`) e passa a usá-los sem reconectar o virtual.
- `dpad-stick.mjs` guarda os ajustes da pessoa e, por cima, os do jogo aberto (só em memória). Arquivo antigo
  (`{"on":true}`) vale como controle virtual e direcional ligados, sem zona morta.
- `SavedProfile` ganha o campo opcional `virtual`.
- O resultado da aplicação do perfil do jogo leva `virtual` ao processo principal; a vigia o limpa quando não
  há mais jogo aberto.

## Fora do escopo

- Zona morta por ângulo ou circular.
- Ligar o controle virtual sozinho.
- No navegador, o cartão continua escondido, mas os ajustes de um perfil importado são preservados.

## Testes

Automáticos: a conta da zona morta (nos limites, sem salto, direcional por cima), a linha de ajuste na ponte
de ponta a ponta, guardar e validar o campo no perfil, aplicar e voltar ao abrir e fechar o jogo, e o cartão.
Manual, uma vez: no jogo, andar reto com um pouco de desvio e ver um jogo cadastrado trocar o direcional.
