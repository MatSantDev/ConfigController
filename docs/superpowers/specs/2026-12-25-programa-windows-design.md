# Programa de Windows

**Objetivo:** abrir o configurador como um programa do Windows, com ícone próprio,
sem navegador nem servidor.

## Caminhos considerados

- **Electron (escolhido):** `.exe` próprio; arquivo grande (cerca de 100 MB).
- **Atalho do Edge em modo app:** leve, mas continua dependendo do Edge.
- **Tauri (descartado):** menor, mas o WebView2 talvez não deixe escolher o controle por WebHID.

## Design

- O programa abre o `dist/index.html`; as telas não mudam e `npm run dev` segue igual.
- "Conectar controle" escolhe o 8BitDo sozinho, sem janela.
- Só dispositivos da 8BitDo (VID `2dc8`) recebem permissão de HID.
- Ícone original: um controle estilizado, sem logotipo da 8BitDo.
- Saída: `.exe` portátil em `release/`, sem instalador e sem assinatura digital.
