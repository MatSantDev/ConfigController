# Turbo e macros pelo app Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turbo com velocidade e macros sem o limite do controle, pelo controle virtual.

**Architecture:** O domínio em TypeScript valida os ajustes; `electron` manda para a ponte numa linha de texto; uma
classe C# pura (`Engine`) transforma o estado lido antes de ele ir ao virtual.

**Tech Stack:** C# 5 (csc do .NET Framework), Electron, React 19, Vitest.

**Spec:** [../specs/2027-01-01-turbo-e-macros-design.md](../specs/2027-01-01-turbo-e-macros-design.md)

## Global Constraints

- Turbo 1 a 20 toques/s; até 50 macros; 200 passos; gatilho de 1 ou 2 botões; nome até 16; intervalo 0 a 65535 ms.
- Passos no formato `Step` de `src/domain/macros.ts` (analógico 0 a 255, centro 127, y 0 = cima).
- Texto da tela em português.

## Review Focus

- `direcional.json` ou perfil antigo, sem `turbo`/`macros`: carrega e não apaga nada.
- Controle desliga no meio de uma macro ligada: nada continua apertado no virtual.
- Passo com 0 ms em modo repetir: a ponte não trava.
- Macro que aperta o próprio gatilho: não se redispara.
- Perfil do jogo troca os ajustes com o botão segurado: a macro antiga para.

### Task 1: Domínio

**Files:** Modify `src/domain/virtual.ts`; Test `src/domain/virtual.test.ts`

**Interfaces:**
- Produces: `TURBO_MAX = 20`, `MACROS_MAX = 50`, `interface Turbo { button: string; hz: number }`,
  `interface AppMacro { name: string; trigger: string[]; mode: 'once' | 'hold' | 'toggle'; intervalMs: number; steps: Step[] }`,
  `Virtual.turbo?: Turbo[]`, `Virtual.macros?: AppMacro[]`, `conflict(v: Pick<Virtual, 'turbo' | 'macros'>): string | null`.

- [ ] Testes: `isVirtual` aceita o formato antigo; recusa hz 0 e 21, gatilho com 3 botões, macro sem passos e
  botão fora de `STEP_BUTTONS`; `conflict` devolve texto para gatilhos iguais, LB contido em LB+A e turbo no
  botão de um gatilho, e `null` sem conflito. Rodar e ver falhar.
- [ ] Implementar (passos validados com `encodeSteps`; `isVirtual` recusa quando `conflict` não é `null`).
- [ ] `npx vitest run src/domain` verde; commit.

### Task 2: Motor na ponte

**Files:** Create `bridge/Engine.cs`, `electron/engine.test.mjs` (arnês como em `electron/mapping.test.mjs`);
Modify `build/bridge.mjs`, `bridge/Bridge.cs`, `bridge/test/E2E.cs`

**Interfaces:**
- Produces: `class Engine { void Load(string line); void Apply(ref Pad pad, long ms); void Reset(); }`, com
  `struct Pad { public ushort buttons; public byte lt, rt; public short lx, ly, rx, ry; }`.
- Linha: `extras <turbo> <macros>`; `<turbo>` = `mask:hz` separados por `,`; `<macros>` =
  `mask:mode:intervalo:passos` separados por `|`, passos `ms.botões.lx.ly.rx.ry` separados por `;`; vazio = `-`.
  `mask` usa os bits do XInput, mais `0x10000` = LT e `0x20000` = RT (apertado acima de 30); `botões` usa a mesma máscara.

- [ ] Testes com relógio falso: turbo 10/s (apertado em 0 e 40 ms, solto em 60 ms); uma vez termina depois de
  soltar; segura para ao soltar; liga e desliga; gatilho escondido até soltar; analógico no centro preserva o
  real; passos de 0 ms terminam; `Load` e `Reset` soltam tudo.
- [ ] Implementar `Engine` sem laço que dependa da soma dos tempos ser maior que zero.
- [ ] Em `Bridge.Copy`: `Apply` antes da zona morta e do direcional para o turbo e o gatilho; a saída da
  macro por cima, depois deles. `Reset` quando o controle some.
- [ ] E2E: uma macro e um turbo aparecem no virtual. `npm test`; `node build/e2e.mjs` só com o controle real
  desligado. Commit.

### Task 3: App

**Files:** Modify `electron/dpad-stick.mjs`, `electron/dpad-stick.test.mjs`, `src/globals.d.ts`
**Create:** `electron/bridge-extras.mjs`, `electron/bridge-extras.test.mjs`

**Interfaces:**
- Consumes: linha `extras` (Task 2).
- Produces: `extrasLine(settings): string`.

- [ ] Testes: a linha exata de um turbo e uma macro; `- -` sem nada; `send()` escreve `ajuste` e `extras`;
  `tune` ignora lista inválida e mantém a anterior; o perfil do jogo substitui e devolve; arquivo antigo carrega.
- [ ] Implementar (`clean` aceita `turbo` e `macros` só se forem válidos); commit.

### Task 4: Tela

**Files:** Create `src/adapters/ui/TurboMacros.tsx`, `TurboMacros.test.tsx`; Modify `DpadStick.tsx`,
`profile-summary.ts`, `profile-summary.test.ts`, `styles/controls.css`

**Interfaces:**
- Consumes: `Virtual`, `conflict` (Task 1); `MacroSteps` de `MacroSteps.tsx`; macros da biblioteca (`library-store.ts`).
- Produces: `TurboMacros({ settings, tune }: { settings: Virtual; tune: (patch: Partial<Virtual>) => void })`.

- [ ] Testes: adicionar turbo chama `tune` com `{ turbo: [...] }`; criar macro só salva sem conflito e mostra o
  texto de `conflict`; trazer da biblioteca copia os passos; o aviso de jogos online aparece; o **Ver** lista
  turbos e macros.
- [ ] Implementar; durante a captura de um passo, mandar as macros vazias e devolver depois; commit.

### Task 5: Documentos e prova no programa

- [ ] README, `docs/ARQUITETURA.md`, `docs/PLANEJAMENTO.md`; `npm test`, `npm run dist`.
- [ ] Testar no controle real quando a pessoa não estiver jogando; instalar depois do ok dela.
