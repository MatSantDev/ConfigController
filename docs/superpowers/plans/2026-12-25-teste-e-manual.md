# Teste ao vivo e manual (plano 1 de 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um arquivo HTML em português que mostra em tempo real o que é acionado no controle e traz o manual em outra página.

**Architecture:** Lógica pura em `src/input/` (testada sem navegador), telas React em `src/ui/`, lendo a Gamepad API a cada quadro. O build gera um único `index.html`.

**Tech Stack:** Vite, React, TypeScript, Vitest, vite-plugin-singlefile.

**Spec:** `docs/superpowers/specs/2026-12-25-configurador-ultimate2-design.md`

A configuração (botões, sticks, vibração, luzes, perfis) é o **plano 2**, escrito depois de descobrir por que "Conectar" não acha o controle no Windows.

## Global Constraints

- Todo texto visível em português do Brasil.
- Alvo: Chrome e Edge, Windows (principal) e Linux.
- Entrega: um único `dist/index.html` que abre com dois cliques (`file://`), sem rede.
- Esta parte só lê a Gamepad API; não envia nada ao controle.
- Desenho do controle e textos do manual são nossos; nada de imagens ou texto copiados da 8BitDo.

## Review Focus

- Página aberta antes de apertar qualquer botão: mostra "Aperte um botão no controle", não um erro.
- Controle desligado com botão apertado: todos os destaques apagam.
- Stick com folga em repouso (ex.: 0,08): não acende nem enche a lista.
- Botão segurado: entra uma vez na lista.
- Mapeamento não padrão (`mapping !== "standard"`, comum em DInput/Bluetooth): avisa que os nomes podem estar errados.

---

### Task 1: Base do projeto e leitura das entradas

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/input/snapshot.ts`
- Test: `src/input/snapshot.test.ts`

**Interfaces (Produces):**
```ts
type InputId = 'A'|'B'|'X'|'Y'|'LB'|'RB'|'LT'|'RT'|'View'|'Menu'|'LS'|'RS'
  |'Up'|'Down'|'Left'|'Right'|'Home'|'LStick'|'RStick'
interface PadLike { buttons: readonly { pressed: boolean; value: number }[]; axes: readonly number[]; mapping: string }
interface Snapshot { active: ReadonlySet<InputId>; left: {x:number;y:number}; right: {x:number;y:number}; lt: number; rt: number; standard: boolean }
const STICK_THRESHOLD = 0.15
const TRIGGER_THRESHOLD = 0.05
function readSnapshot(pad: PadLike | null): Snapshot   // null => tudo vazio/zero, standard: true
function newlyActive(prev: Snapshot, next: Snapshot): InputId[]
```
Índices padrão: botões 0..16 = A, B, X, Y, LB, RB, LT, RT, View, Menu, LS, RS, Up, Down, Left, Right, Home; eixos 0,1 = stick esquerdo, 2,3 = direito.

- [ ] **Step 1:** `git init`; criar os arquivos de base (scripts `dev`, `build` = `tsc --noEmit && vite build`, `test` = `vitest run`; `vite.config.ts` com os plugins `react()` e `viteSingleFile()`); `npm install`.
- [ ] **Step 2: Testes que falham** (`pad(overrides)` monta um PadLike com 17 botões soltos e 4 eixos zerados):
```ts
expect(readSnapshot(pad({press:[0,10]})).active).toEqual(new Set(['A','LS']))
expect(readSnapshot(pad({axes:[0.08,0,0,0]})).active.size).toBe(0)
expect(readSnapshot(pad({axes:[0.5,0,0,0]})).active.has('LStick')).toBe(true)
expect(readSnapshot(pad({values:{6:0.4}})).active.has('LT')).toBe(true)
expect(readSnapshot(pad({values:{6:0.4}})).lt).toBe(0.4)
expect(readSnapshot(null).active.size).toBe(0)
expect(readSnapshot(pad({mapping:''})).standard).toBe(false)
const a = readSnapshot(pad({press:[0]}))
expect(newlyActive(a, a)).toEqual([])
expect(newlyActive(readSnapshot(null), a)).toEqual(['A'])
```
- [ ] **Step 3:** `npm test` → falha (funções inexistentes).
- [ ] **Step 4:** Implementar `src/input/snapshot.ts`. LT/RT ativam por `value > TRIGGER_THRESHOLD`; stick ativa por `Math.hypot(x,y) > STICK_THRESHOLD`.
- [ ] **Step 5:** `npm test` → passa. Commit `base do projeto e leitura das entradas`.

### Task 2: Tela de teste

**Files:**
- Create: `src/main.tsx`, `src/ui/App.tsx`, `src/ui/useGamepad.ts`, `src/ui/TestPage.tsx`, `src/ui/ControllerSvg.tsx`, `src/ui/labels.ts`, `src/ui/style.css`
- Test: `src/ui/labels.test.ts`

**Interfaces:**
- Consumes: `readSnapshot`, `newlyActive`, `Snapshot`, `InputId` (Task 1).
- Produces: `useGamepad(): { snapshot: Snapshot; name: string | null }`; `ControllerSvg({ active }: { active: ReadonlySet<InputId> })`; `describe(id: InputId, s: Snapshot): string`; `App` com abas "Teste" e "Manual".

- [ ] **Step 1: Teste que falha**, com `s` vindo de `readSnapshot`:
```ts
expect(describe('A', s)).toBe('Botão A')
expect(describe('LS', s)).toBe('Clique do analógico esquerdo')
expect(describe('LT', s /* lt 0.4 */)).toBe('Gatilho LT (40%)')
expect(describe('LStick', s /* x 0, y -1 */)).toBe('Analógico esquerdo: cima')
```
- [ ] **Step 2:** `npm test` → falha.
- [ ] **Step 3:** Implementar. `useGamepad` usa `requestAnimationFrame` e o primeiro gamepad cujo `id` contenha `2dc8` ou `8BitDo`, senão o primeiro conectado. `TestPage`: desenho com destaque (inclusive sticks, cliques e gatilhos), ponto da posição de cada stick, barras de LT/RT, lista dos 10 últimos acionados, aviso sem controle e aviso de mapeamento não padrão. Nota fixa: "Star, L4, R4, PL e PR não são informados ao navegador."
- [ ] **Step 4:** `npm test && npm run build` → passa; existe `dist/index.html`. Abrir pelo `npm run dev` e conferir a tela. Commit `tela de teste ao vivo`.

### Task 3: Manual

**Files:**
- Create: `src/ui/ManualPage.tsx`, `src/ui/manual.ts`
- Modify: `src/ui/App.tsx`
- Test: `src/ui/manual.test.ts`

**Interfaces (Produces):** `const MANUAL: { id: string; titulo: string; itens: string[] }[]`

- [ ] **Step 1: Teste que falha:**
```ts
expect(MANUAL.map(s => s.id)).toEqual(['ligar','conexoes','parear','turbo','extras','luzes','bateria','calibrar','seguranca'])
expect(MANUAL.every(s => s.itens.length > 0)).toBe(true)
```
- [ ] **Step 2:** `npm test` → falha.
- [ ] **Step 3:** Escrever o conteúdo com estes fatos (manual oficial):
  - ligar: Home liga; segurar 3 s desliga; 8 s força o desligamento.
  - conexoes: chave traseira em 2.4G ou BT. Windows: 2.4G com o receptor USB, ou cabo. Android 13+: Bluetooth.
  - parear: receptor: chave em 2.4G, ligar, segurar Pair 3 s até o LED piscar rápido, conectar o receptor. Bluetooth: chave em BT, ligar, segurar Pair 3 s (só na primeira vez), parear com "8BitDo Ultimate 2 Wireless".
  - turbo: segurar o botão e apertar Star liga (duas vezes = turbo automático); repetir com um toque desliga. Não vale para direcional, Home, LS/RS; não fica salvo ao desligar.
  - extras: segurar L4/R4/PL/PR + botão(ões) desejado(s) + Quadrado; só o extra + Quadrado limpa. LS/RS não são aceitos.
  - luzes: Star alterna rastro, anel de fogo, arco-íris, desligado. Star + cima/baixo: brilho (rastro e arco-íris) ou velocidade (anel de fogo). Star + esquerda/direita: cor.
  - bateria: 1000 mAh; 25 h Bluetooth, 20 h 2.4G, 4 h de carga. LED pisca = fraca; fixo = carregando; apagado = cheia. Desliga após 1 min sem conectar ou 15 min parado; não desliga no cabo.
  - calibrar: ligado, segurar LB+RB+Menos+Mais 8 s; girar os analógicos na borda 2–3 vezes; apertar gatilhos até o fim 2–3 vezes; repetir a combinação. Zona morta zero: Menos+Mais 5 s (FAQ oficial).
  - seguranca: luzes piscantes (epilepsia/fotossensibilidade: desligue os efeitos); não desmontar; usar acessórios do fabricante.
  - Mencionar também as chaves de modo dos gatilhos, atrás do controle.
  - Rodapé com links: `https://download.8bitdo.com/Manual/Controller/Ultimate/Ultimate-2-Wireless-Controller-EN.pdf` e `https://support.8bitdo.com/faq/ultimate-2-wireless-controller.html`.
- [ ] **Step 4:** `npm test && npm run build` → passa. Commit `manual do controle em português`.
- [ ] **Step 5 (usuário):** copiar `dist/index.html` para o Windows, abrir no Chrome/Edge e apertar botões, analógicos e gatilhos.
