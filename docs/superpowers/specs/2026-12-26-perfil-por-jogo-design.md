# Perfil por jogo

## Para quê

O controle já estar com o ajuste certo quando um jogo abre, sem precisar entrar no
app.

## O que faz

- Aba **Jogos**: a pessoa escolhe o `.exe` do jogo e um perfil da biblioteca.
- O **Perfil 3** fica reservado para os jogos; o 1 e o 2 não são tocados.
- Com o app na bandeja, ao abrir um jogo da lista ele grava o perfil (com as
  macros) no 3 e o ativa. Se o 3 já estiver igual, não grava.
- Ao fechar o jogo, o controle fica como está.
- Antes da primeira gravação vale o backup automático de sempre.
- Sem controle ligado, ou se a gravação falhar, avisa pelo ícone da bandeja.

## Fora do escopo

Trocar ajustes no meio do jogo, detectar jogos sozinho e voltar o perfil anterior
ao fechar.

## Caminhos considerados

| Caminho | Ganha | Perde |
|---|---|---|
| **Gravar da biblioteca no Perfil 3** (escolhido) | quantos jogos quiser | grava na memória do controle a cada troca de jogo |
| Só trocar entre os 3 perfis do controle | quase não grava | no máximo 3 ajustes |

## A confirmar no controle real

1. **Confirmado:** gravar outro `cur_slot` troca o perfil ativo. Testado em
   26/12/2026 (firmware 1.06, cabo): o controle aceitou o valor, as luzes de
   perfil mudaram e a volta ao original funcionou. Foi testado entre o Perfil 1 e
   o padrão. O app não precisa pedir para apertar o botão de perfil.
2. **Confirmado:** dá para gravar com um jogo usando o controle. Com o Stardew
   Valley aberto (26/12/2026, cabo) a gravação e a volta funcionaram, e o jogo
   continuou respondendo ao controle.

## Fica para o plano

Como a bandeja percebe o processo do jogo (consultar a lista de processos de
tempos em tempos) e quem grava com a janela fechada (a mesma janela oculta que
hoje lê a bateria).
