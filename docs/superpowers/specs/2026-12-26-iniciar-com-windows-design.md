# Iniciar com o Windows

## Para quê

O perfil por jogo e o histórico da bateria só funcionam com o app aberto. Assim a
pessoa não precisa lembrar de abri-lo depois de ligar o PC.

## O que faz

- Item **Iniciar com o Windows** no menu do ícone da bandeja, desligado por padrão.
- Ligado, o app abre no login só na bandeja, sem mostrar a janela.
- Se a pessoa desativar o app na lista de inicialização do Windows, o item aparece
  desmarcado. Marcar de novo reativa.
- Atualizar mantém a escolha; desinstalar tira o app da inicialização.

## Fora do escopo

Opção dentro da tela do app e atraso configurável no login.

## Caminhos considerados

| Caminho | Ganha | Perde |
|---|---|---|
| **Entrada `Run` do usuário, pelo Electron** (escolhido) | sem administrador, aparece no Gerenciador de Tarefas | nada relevante |
| Atalho na pasta Inicializar | fácil de ver | o app teria de criar e apagar o arquivo |
| Tarefa agendada | permite atraso | mais complexa, e escondida para a pessoa |
