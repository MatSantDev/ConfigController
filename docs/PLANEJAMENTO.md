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
| 8 | Suporte a outros controles | G |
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
- Fazer antes da ideia 8.

## 7. Instalador com atualização automática

- Trocar o portátil por instalador (NSIS do `electron-builder`) e usar as
  releases do GitHub como fonte de atualização. O portátil não se atualiza.
- Sem assinatura de código o Windows continua avisando.
- Depende da ideia 1.
- **Pronto quando:** uma versão antiga instalada se atualiza sozinha.

## 8. Suporte a outros controles

- Hoje o app assume o Ultimate 2: identificadores, registro de 1592 bytes,
  desenho e manual.
- Separar o que é de cada modelo (identificação, protocolo, desenho, categorias
  disponíveis) do que é comum (telas, backup, gravação).
- Precisa do controle em mãos ou do protocolo documentado. Sem isso, não dá
  para prometer um modelo.
- **Primeiro passo:** escolher o segundo controle e rodar o diagnóstico de
  conexão nele.
