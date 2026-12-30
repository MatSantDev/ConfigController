# Direcional como analógico esquerdo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Segurar o direcional move o analógico esquerdo de um controle virtual, com o real escondido dos jogos.

**Architecture:** Ponte em C# (XInput → ViGEm, vibração de volta). `electron/` decide, esconde pelo HidHideCLI e guarda a escolha. A tela só mostra estado e botão.

**Tech Stack:** C# 5 (`csc.exe` do .NET Framework), Nefarius.ViGEm.Client 1.21.256, Electron 45, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-direcional-analogico-design.md`

## Global Constraints

- Vem desligado; a escolha fica no PC. Nada é gravado no controle. Só XInput.
- Deixar o controle sumido é a pior falha: desfazer ao desligar, sair, cair e abrir.
- Sem dependência npm nova. Textos em português. Commits sem linhas de coautoria.
- Instalar drivers fica fora do app.

## Review Focus

- App morto ou PC desligado com o controle escondido: a ponte desfaz no fim da entrada; `RunOnce` desliga o
  esconderijo no próximo login (Task 2).
- Quem já usa o HidHide: só sai o que o app pôs; `cloak` só desliga se o app ligou (Task 2).
- Linha atrasada da ponte antiga depois de desligar: não esconde nada (Task 3).

---

### Task 1: Ponte em C#
Files: `bridge/Mapping.cs`, `bridge/Bridge.cs`, `build/bridge.mjs`, `electron/mapping.test.mjs`.
Produces: `Mapping.Stick(ushort buttons, short lx, short ly, out short x, out short y)`; executável
`bridge.exe <HidHideCLI.exe>` com saída `esperando` | `ligado` | `erro <msg>`, entrada `desfaz <argumentos>`
e `limpo`; fim da entrada roda o que foi guardado e sai.
- [ ] Teste: cima `0,32767`; baixo+esquerda `-32768,-32768`; solto devolve o real; só o eixo apertado muda.
- [ ] Ver falhar, implementar, compilar com `node build/bridge.mjs` sem erro, commit.

### Task 2: HidHide
Files: `electron/hidhide.mjs`, `electron/hidhide.test.mjs`.
Produces: `createHidHide({ cli, stateFile, run, exists })` → `{ installed(), allow(exe), inverted(), hide(), show() }`;
`hide()` devolve as linhas de argumentos para desfazer e lança se não achar o controle (`VID_2DC8`);
`show()` desfaz o que o arquivo de estado lista.
- [ ] Testes, ver falhar, implementar, ver passar, commit.

### Task 3: Liga e desliga
Files: `electron/dpad-stick.mjs`, `electron/dpad-stick.test.mjs`.
Produces: `createDpadStick({ file, hidhide, spawn, bridge, cli, appExe, vigem, onChange })` →
`{ state(), set(on), start(), stop() }`; estado `{ on, status: 'off'|'waiting'|'active'|'missing'|'error', missing: ('vigem'|'hidhide')[], message? }`.
- [ ] Testes, ver falhar, implementar, ver passar, commit.

### Task 4: Tela, bandeja e pacote
Files: `electron/main.mjs`, `tray.mjs`, `preload.cjs`, `src/globals.d.ts`, `src/adapters/ui/DpadStick.tsx` (+ teste),
`Editor.tsx`, `package.json`, `.gitignore`, `README.md`, `docs/ARQUITETURA.md`.
Produces: `window.desktop.dpadStick()` e `setDpadStick(on)` → estado; `extraResources` `build/bridge` → `bridge`.
- [ ] Teste do cartão, ver falhar, implementar, suíte e `npm run build`, commit.

## Prova manual, no Windows (fora do alcance da nuvem)

1. `npm run app` com ViGEmBus e HidHide instalados: o jogo não vê o controle real e a ponte continua lendo.
2. Um jogo real obedece ao virtual como jogador 1.
3. Desligar, sair, matar o processo do app: o controle volta.
