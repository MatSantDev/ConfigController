# Planejamento

Ideias combinadas para depois, na ordem sugerida. Tamanho: **P** (pequeno),
**M** (médio), **G** (grande). Cada uma vai em uma branch própria, com testes, e
só entra na `main` depois de testada no controle real.

| Ordem | Ideia | Tamanho |
|---|---|---|
| 1 | Publicar a release com o `.exe` (feita: v0.5.0) | P |
| 2 | Clicar no desenho para editar (feita) | P |
| 3 | Copiar um perfil para outro (feita) | P |
| 4 | Biblioteca de perfis (feita) | M |
| 5 | Ícone na bandeja com a bateria (feita) | M |
| 6 | Dividir os arquivos grandes (feita) | M |
| 7 | Instalador com atualização automática (feita) | M |
| 9 | Perfil por jogo (feita: 0.16.0) | M |
| 10 | Iniciar com o Windows (feita: 0.19.0) | P |
| 11 | Linha do tempo e prévia das macros (feita: 0.20.0) | M |
| 12 | Teste de reflexo e histórico de drift (feita: 0.20.0) | P |
| 13 | Diário de jogo com tempo e bateria (feita: 0.20.0) | M |

## 1. Release com o `.exe`

- Tag `v0.5.0`, o `ConfiguradorUltimate2.exe` anexado e notas em português.
- Publicar pelo `gh release create` ou pela página de releases do GitHub.
- Avisar nas notas que o arquivo não é assinado (aviso do SmartScreen) e que o
  projeto não é oficial.
- **Pronto quando:** dá para baixar o `.exe` sem login e ele abre.

## 2. Clicar no desenho para editar

- Hoje só as legendas em volta do desenho levam ao ajuste (`Pad.tsx`).
- Fazer o próprio botão, analógico ou gatilho desenhado abrir a categoria e
  destacar o item.
- Cuidar do teclado e do leitor de tela, sem perder o brilho do botão apertado.
- **Pronto quando:** cada parte desenhada que tem ajuste abre o ajuste certo.

## 3. Copiar um perfil para outro

- Na aba Perfil: "Copiar este perfil para o Perfil 2 ou 3".
- A cópia fica só na tela e passa pela aba Gravar, como qualquer alteração.
- Verificar o que é global (tema de LED) e não deve entrar na cópia.
- **Pronto quando:** depois de gravar, os dois perfis se comportam igual.

## 4. Biblioteca de perfis

- Guardar perfis com nome no PC (ex.: "Corrida", "Luta") e aplicar em qualquer
  um dos três do controle.
- Reaproveitar o formato do backup (`src/application/backup.ts`); exportar e
  importar em `.json`.
- Decidir onde guardar: `localStorage` é mais simples, arquivo em disco
  sobrevive a uma reinstalação.
- Depende da ideia 3.
- **Pronto quando:** salvar, fechar o app, reabrir e aplicar um perfil.

## 5. Ícone na bandeja com a bateria

- Ícone perto do relógio com o nível da bateria e aviso quando estiver baixa.
- Fechar a janela passa a minimizar para a bandeja (com opção de desligar).
- Mexe em `electron/main.mjs` e precisa de um canal entre a janela e o processo
  principal, que hoje não existe.
- Primeiro confirmar no controle real em quais modos a bateria é informada.
- **Pronto quando:** o nível bate com o do controle e "Sair" fecha de verdade.

## 6. Dividir os arquivos grandes

- `styles.css` (cerca de 800 linhas), `Editor.tsx` e `App.tsx` (cerca de 450
  cada).
- Uma categoria por arquivo no editor, conexão fora do `App.tsx` e um CSS por
  área.
- Não muda nada na tela; os testes têm que passar sem alteração.

## 7. Instalador com atualização automática

- Trocar o portátil por instalador (NSIS do `electron-builder`) e usar as
  releases do GitHub como fonte de atualização. O portátil não se atualiza.
- Sem assinatura de código o Windows continua avisando.
- Depende da ideia 1.
- **Pronto quando:** uma versão antiga instalada se atualiza sozinha.

## Escolhidas (30/12/2026)

As três primeiras estão feitas; o aviso de bateria ainda não foi visto funcionando. Teclado e
mouse e turbo e macros passam por desenho e aprovação antes do código.

| Ideia | Tamanho |
|---|---|
| Ver o que cada perfil da biblioteca tem | M |
| Backup automático fora da pasta Downloads | P |
| Aviso de bateria ao abrir o jogo | P |
| Controle como teclado e mouse (feito, falta testar no controle) | G |
| Turbo e macros pelo app (feito) | G |

- **Ver o perfil da biblioteca:** hoje a lista mostra só o nome, e não dá para saber o que está configurado.
  Mostrar botões trocados, analógicos, gatilhos, vibração, luzes, macros e controle virtual antes de aplicar.
- **Backup automático:** o `backup-ultimate2-antes-de-gravar.json` deixa de ir para Downloads e vai para uma
  pasta do próprio app (proposta: `backups`, dentro dos dados do app; a confirmar). Apagar os antigos que
  estão em Downloads e decidir quantos guardar. A versão de navegador não escolhe a pasta.
- **Teclado e mouse** e **turbo e macros:** só funcionam com o app aberto e podem ser proibidos em jogos online.

## Ideias soltas

Banco de ideias: tudo o que já foi levantado. Nada aqui está desenhado nem testado.

### Sem o controle virtual

| Ideia | O que faz | Tamanho |
|---|---|---|
| Ver o que cada perfil da biblioteca tem (escolhida) | mostra a configuração antes de aplicar | M |
| Backup automático fora de Downloads (escolhida) | guarda numa pasta do app e não deixa sobras | P |
| Comparar dois perfis | mostra lado a lado o que muda entre eles | P |
| Aviso de bateria ao abrir o jogo (escolhida) | avisa se a carga não dá para uma sessão como as do diário | P |
| Teste dos gatilhos | mede o curso, se chega a 100% e se volta a zero, com histórico | P |
| Desfazer gravações | guarda as configurações anteriores e volta a qualquer uma | M |
| Ficha do controle | junta drift, gatilhos, reflexo e bateria num relatório com a evolução | M |
| Teste de resposta do controle | mede de quanto em quanto tempo ele manda dados, no cabo e no receptor | M |

### Com o controle virtual (só com o app aberto)

| Ideia | O que faz | Tamanho |
|---|---|---|
| Curva de resposta dos analógicos | mais suave no centro, mais rápida na borda | P |
| Compensar a zona morta do jogo | o menor movimento já passa da zona morta que o jogo impõe | P |
| Gatilhos por jogo | ponto de acionamento e curso, ou disparo com toque leve | P |
| Modo precisão | segurando um botão, o analógico fica mais lento, para mirar | P |
| Botão segurado move o analógico | o que as macros não fazem | M |
| Direcional no analógico direito | escolher qual analógico o direcional move | P |
| Controle virtual ligado por jogo | ligar a função sem a chave sempre ativa; hoje exigiria religar o controle | M |
| Botão Home no virtual | passar o Home, que talvez não chegue hoje | P |
| Segunda função (shift) | segurando um botão, os outros mudam de função | M |
| Turbo e macros pelo app (escolhida) | sem o limite de 4 macros do controle | G |
| Controle como teclado e mouse (escolhida) | para jogos e programas sem suporte a controle | G |

Os botões L4, R4, PL e PR não chegam à ponte: ela só vê a função que o controle deu a eles. Turbo, macros e
controle virtual podem ser proibidos em jogos online.

### Manutenção

| Item | O que falta | Tamanho |
|---|---|---|
| Publicar a 0.22.0 (feita) | release no GitHub, com o turbo, as macros e as telas novas | P |
| Testar no controle real | vibração, aviso de turbo, cor da edição, botões extras no DInput | P |
| Teste do GitHub | a prova da ponte falhou na versão anterior do branch e não rodou de novo | P |
