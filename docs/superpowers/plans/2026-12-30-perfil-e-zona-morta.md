# Controle virtual no perfil e zona morta por eixo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Zona morta horizontal e vertical no controle virtual, com desenho ao vivo, guardada no perfil.

**Architecture:** A ponte corrige os eixos e conta à tela onde o controle real está. `dpad-stick.mjs` guarda os
ajustes e, por cima, os do jogo aberto. `SavedProfile.virtual` leva os ajustes na biblioteca.

**Tech Stack:** C# 5, Electron, React 19, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-perfil-e-zona-morta-design.md`

## Global Constraints

- Ajustes: `{ dpad: boolean, lx, ly, rx, ry }`, inteiros de 0 a 50 (% ignorada naquele eixo).
- Mudam sem reconectar o virtual. O perfil nunca liga nem desliga o controle virtual.
- Sem dependência nova. Textos em português. Commit só quando o usuário pedir.

## Review Focus

- `direcional.json` antigo (`{"on":true}`) ou com valor fora da faixa: vale direcional ligado e zona 0 a 50.
- Atualizar na biblioteca com a chave desligada ou no navegador: não perde o `virtual` guardado.

### Task 1: conta e ponte
`bridge/Mapping.cs` (`short Axis(short v, int percent)`, `Stick(..., bool dpad, int lx, int ly, ...)`), `bridge/Bridge.cs`
(entrada `ajuste <d> <lx> <ly> <rx> <ry>`; saída `eixos <lx> <ly> <rx> <ry> <botões>`, no máximo a cada 30 ms),
`bridge/test/E2E.cs`, `electron/mapping.test.mjs`.

### Task 2: guardar
`electron/dpad-stick.mjs` (`tune(patch)`, `game(virtual|null)`, `axes()`), `electron/games.mjs` (`onVirtual`),
`electron/main.mjs`, `preload.cjs`, `src/domain/virtual.ts`, `src/domain/library.ts`, `src/adapters/game.ts`.

### Task 3: tela
`src/adapters/ui/DpadStick.tsx`, `StickZone.tsx`, `useVirtual.ts`, `Library.tsx`, aplicar da biblioteca.

- [ ] Em cada tarefa: teste, ver falhar, implementar, ver passar.
- [ ] No fim: `npm run bridge`, `node build/e2e.mjs`, `npx vitest run`, `npx tsc --noEmit`, `npm run app`.
