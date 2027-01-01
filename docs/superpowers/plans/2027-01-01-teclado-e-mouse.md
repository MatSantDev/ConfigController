# Controle como teclado e mouse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O controle virtual pode virar teclado e mouse em vez de Xbox 360.

**Architecture:** `Virtual` ganha `mode` e `keys`. O app manda o mapa à ponte numa linha `teclas`; uma classe C# pura (`bridge/Keys.cs`) transforma o estado do controle em eventos, e `Bridge.cs` os envia com SendInput sem criar o virtual.

**Tech Stack:** C# 5 (csc do Windows), Electron, React 19, Vitest.

**Spec:** docs/superpowers/specs/2027-01-01-teclado-e-mouse-design.md

## Global Constraints

- C# 5: sem `?.`, `$""` ou `out var`.
- Textos da tela em português.
- `direcional.json` e perfis antigos continuam valendo: sem `mode` é `'xbox'`.
- Nenhuma dependência nova.
- Commits sem linhas de coautoria.

## Review Focus

1. Controle desliga ou ponte fecha com tecla apertada → a tecla é solta (Task 2 `Release`, Task 5).
2. Mapa muda com botão segurado → a tecla antiga solta e a nova só vale no próximo aperto (Task 2).
3. Dois botões na mesma tecla → soltar um não solta a tecla (Task 2).
4. Analógico com desvio no centro → o cursor não anda (Task 2).
5. Perfil antigo com ajustes do virtual, aberto com o app em teclado e mouse → o jogo recebe Xbox 360 (Task 4).

---

### Task 1: Domínio

**Files:** Modify `src/domain/virtual.ts`, test `src/domain/virtual.test.ts`

**Interfaces (Produces):**
- `type PadInput` = os 16 nomes de `STEP_BUTTONS`
- `type StickUse = 'none' | 'mouse' | 'scroll' | 'wasd' | 'arrows'`
- `interface KeyMap { buttons: Partial<Record<PadInput, string>>; left: StickUse; right: StickUse; speed: number }`
- `Virtual.mode?: 'xbox' | 'keys'`, `Virtual.keys?: KeyMap`
- `OUTPUTS: ReadonlyArray<readonly [id: string, label: string]>`: `MouseLeft`, `MouseRight`, `MouseMiddle`; `A`–`Z`, `0`–`9`, `F1`–`F12`; `Up`, `Down`, `Left`, `Right`, `Space`, `Enter`, `Escape`, `Tab`, `Backspace`, `Shift`, `Ctrl`, `Alt`, `Win`, `Insert`, `Delete`, `Home`, `End`, `PageUp`, `PageDown`
- `PRESETS: { desktop: KeyMap; game: KeyMap }` com a tabela "Modelos" do desenho, `speed: 5`

- [ ] **Step 1: Testes que falham**

```ts
it('aceita os dois modelos e recusa mapa estragado', () => {
  const base = { dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 }
  for (const keys of [PRESETS.desktop, PRESETS.game]) expect(isVirtual({ ...base, mode: 'keys', keys })).toBe(true)
  expect(isVirtual({ ...base, mode: 'mouse' })).toBe(false)
  for (const bad of [{ buttons: { A: 'Nada' } }, { buttons: { Z9: 'A' } }, { left: 'x' }, { speed: 0 }, { speed: 11 }])
    expect(isVirtual({ ...base, mode: 'keys', keys: { ...PRESETS.game, ...bad } })).toBe(false)
})
it('modelo Jogo', () => {
  expect(PRESETS.game).toMatchObject({ left: 'wasd', right: 'mouse', buttons: { A: 'Space', RT: 'MouseLeft', Up: '1', Right: '2' } })
})
```

- [ ] **Step 2:** `npx vitest run src/domain/virtual.test.ts` → FAIL
- [ ] **Step 3:** Implementar; `isVirtual` valida `mode` e `keys` quando presentes.
- [ ] **Step 4:** mesmo comando → PASS
- [ ] **Step 5:** commit `teclado e mouse: mapa e modelos`

### Task 2: Motor das teclas (C#)

**Files:** Create `bridge/Keys.cs`, `electron/keys.test.mjs`; modify `build/bridge.mjs` (incluir `Keys.cs`)

**Interfaces:**
- Consumes: `struct Pad` de `bridge/Engine.cs`
- Produces:
  - `struct Out { public int dx, dy, wheel, hwheel; }`
  - `class Keys { public bool Paused; public void Load(string line); public Out Step(Pad pad, long ms, List<int> events); public void Release(List<int> events); }`
  - evento: `+código` aperta, `-código` solta. Código: scan code; estendida soma 256; cliques 513 (esquerdo), 514 (direito), 515 (meio)
  - linha: `teclas <velocidade> <esquerdo> <direito> <bit:código,...|->`, analógico `n` nada, `m` mouse, `s` rolagem, `w` WASD, `a` setas; bits do XInput com `0x10000` = LT e `0x20000` = RT, gatilho apertado acima de 30

Regras e valores:
- Cada código fica apertado enquanto ao menos uma origem (botão ou direção de analógico) o pede.
- `Load` solta tudo no `Step` seguinte; botão já segurado só vale depois de solto. `Release` solta na hora.
- Voltar (`0x20`) + Início (`0x10`) por 2000 ms alterna `Paused` uma vez até soltar; com os dois segurados, as ações deles ficam soltas; pausado, nada aperta e o mouse não anda.
- Mouse: zona morta radial de 10%, `r` de 0 a 1 reescalado, `pixels/s = velocidade * 200 * r²`, fração acumulada entre passos; cima do controle = `dy` negativo. O tempo de um passo conta no máximo 50 ms.
- Rolagem: mesma conta, `unidades/s = velocidade * 240 * r²`; cima do controle = `wheel` positivo.
- WASD e setas: eixo além de 16384 aperta aquela direção.
- Códigos WASD 17, 30, 31, 32; setas cima 328, esquerda 331, direita 333, baixo 336.

- [ ] **Step 1: Testes que falham** — mesmo molde de `electron/engine.test.mjs`: um `Main` compilado com `Engine.cs` e `Keys.cs`, argumentos = linha e quadros `ms.botões.lt.rt.lx.ly.rx.ry`, saída por quadro `eventos;dx;dy;wheel;pausado`. Casos (`A = 0x1000`, `B = 0x2000`):
  - `teclas 5 n n 4096:57`: apertar dá `+57`, segurar dá nada, soltar dá `-57`
  - `4096:57,8192:57`: A, A+B, B, nada → `+57`, nada, nada, `-57`
  - carregar outra linha com A segurado (prefixo no quadro): `-57`, e nenhum `+` até soltar e apertar
  - `w n -`: `ly=32767` → `+17`; `lx=32767,ly=32767` → também `+32`; centro → solta os dois
  - `teclas 5 m n -`: `lx=3000` por 1 s de passos de 10 ms → `dx` somado 0; `lx=32767` por 1 s → soma entre 950 e 1050; `ly=32767` → soma de `dy` negativa
  - `teclas 5 n s -`: `ry=32767` por 1 s → soma de `wheel` entre 1150 e 1250
  - `0x30:1,4096:57`: segurar `0x30` por 2000 ms → pausado, `-1`, e A não aperta; soltar e segurar de novo 2000 ms → despausa
- [ ] **Step 2:** `npx vitest run electron/keys.test.mjs` → FAIL
- [ ] **Step 3:** Implementar `bridge/Keys.cs`.
- [ ] **Step 4:** mesmo comando → PASS; `npm run bridge` (ou o script do `package.json` que roda `build/bridge.mjs`) compila
- [ ] **Step 5:** commit `teclado e mouse: motor na ponte`

### Task 3: Linha `teclas`

**Files:** Modify `electron/bridge-extras.mjs`, test `electron/bridge-extras.test.mjs`

**Interfaces (Produces):** `cleanKeys(map): KeyMap | null`, `keysLine(map): string` no formato da Task 2; a tabela nome → código cobre todo `OUTPUTS`.

- [ ] **Step 1: Testes que falham**

```js
it('linha das teclas', () => {
  expect(keysLine({ speed: 5, left: 'wasd', right: 'mouse', buttons: { A: 'Space', RT: 'MouseLeft', Up: 'Up' } }))
    .toBe('teclas 5 w m 4096:57,131072:513,1:328')
  expect(keysLine({ speed: 1, left: 'none', right: 'scroll', buttons: {} })).toBe('teclas 1 n s -')
  expect(cleanKeys({ speed: 5, left: 'none', right: 'none', buttons: { A: 'Nada' } })).toBeNull()
})
it('todo nome oferecido na tela tem código', () => {
  for (const [id] of OUTPUTS) expect(cleanKeys({ speed: 5, left: 'none', right: 'none', buttons: { A: id } })).not.toBeNull()
})
```

- [ ] **Step 2:** `npx vitest run electron/bridge-extras.test.mjs` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS
- [ ] **Step 5:** commit `teclado e mouse: linha para a ponte`

### Task 4: O app

**Files:** Modify `electron/dpad-stick.mjs`, test `electron/dpad-stick.test.mjs`

**Interfaces:**
- Consumes: `cleanKeys`, `keysLine`
- Produces: `clean()` aceita `mode` e `keys`; no modo `keys` a ponte recebe o argumento extra `teclas` e a linha `keysLine`; `state().paused === true` depois da saída `pausado` e some com `retomado`

Regras: modo mudou (por `tune` ou `game`) com a ponte ligada → `stop()` e `connect()`; `vigem` só falta no modo `xbox`; `game(virtual)` usa `{ mode: 'xbox', ...virtual }`.

- [ ] **Step 1: Testes que falham**
  - `tune({ mode: 'keys', keys })` com a ponte ligada: filho antigo com stdin encerrado, novo filho com `args` `['bridge.exe', 'cli.exe', 'teclas']`, `sent` contém `teclas 5 w m`
  - modo `keys` com `vigem: false` → status `waiting`; modo `xbox` → `missing: ['vigem']`
  - base em `keys`, `game({ dpad: true, lx: 0, ly: 0, rx: 0, ry: 0 })` → novo filho sem `teclas`; `game(null)` → volta com `teclas`
  - `say('pausado')` → `paused: true`; `say('retomado')` → sem `paused`
- [ ] **Step 2:** `npx vitest run electron/dpad-stick.test.mjs` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS
- [ ] **Step 5:** commit `teclado e mouse: o app troca o modo da ponte`

### Task 5: A ponte envia

**Files:** Modify `bridge/Bridge.cs`, `bridge/test/E2E.cs` (só se compartilhar o protocolo)

**Interfaces:** Consumes `Keys`; argumento `args[1] == "teclas"`.

- Nesse modo não há `ViGEmClient` nem virtual; `own = -1`; mesmas saídas `esperando`, `ligado`, `eixos`, mais `pausado`/`retomado`.
- Antes de `Step`, aplicar `Mapping.Axis` com as zonas de `tune`.
- `SendInput`: teclado com `KEYEVENTF_SCANCODE` (`0x8`), estendida `0x1`, soltar `0x2`; Windows (`347`) é estendida; mouse `MOVE 0x1`, esquerdo `0x2/0x4`, direito `0x8/0x10`, meio `0x20/0x40`, roda `0x800`, roda horizontal `0x1000`.
- `Release` ao perder o controle e no `finally`.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `npm run bridge` compila; `npx vitest run electron` → PASS
- [ ] **Step 3:** commit `teclado e mouse: a ponte aperta teclas e move o mouse`

### Task 6: A tela

**Files:** Create `src/adapters/ui/KeyMapping.tsx`, `KeyMapping.test.tsx`; modify `DpadStick.tsx`, `DpadStick.test.tsx`, `profile-summary.ts` (+ teste), `styles/controls.css`

**Interfaces:** `KeyMapping({ map, tune }: { map: KeyMap; tune: (patch: Partial<Virtual>) => void })`

- Na primeira carta: escolha "Xbox 360" / "Teclado e mouse". Ao escolher teclado sem `keys`, gravar `PRESETS.desktop`.
- No modo teclado: sub-abas "Teclas" e "Zona morta"; somem Turbo, Macros e "Direcional como analógico esquerdo".
- "Teclas": botões "Modelo: área de trabalho" e "Modelo: jogo", um seletor por entrada (com "nada"), um por analógico, velocidade de 1 a 10, e os limites do desenho em uma dica.
- Pausado: "Pausado. Segure Voltar + Início por 2 segundos para retomar."
- Resumo do perfil: "Controle vira teclado e mouse" e cada entrada mapeada.

- [ ] **Step 1: Testes que falham**: escolher "Teclado e mouse" chama `tuneVirtual({ mode: 'keys', keys: PRESETS.desktop })`; trocar o seletor de A para "nada" remove `A` de `buttons`; no modo teclado não há aba "Turbo"; `summarize` de um perfil em teclado mostra "Controle vira teclado e mouse".
- [ ] **Step 2:** `npx vitest run src/adapters/ui` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → tudo PASS; `npm run build` sem erros
- [ ] **Step 5:** commit `teclado e mouse: a tela`

### Task 7: Documentos

**Files:** `README.md`, `docs/ARQUITETURA.md`, `docs/PLANEJAMENTO.md`, o texto do Manual no app, `package.json` e `package-lock.json` (0.23.0)

- [ ] **Step 1:** Descrever o modo e os limites; marcar a ideia como feita.
- [ ] **Step 2:** `npm test` → PASS; `npm run dist` gera o instalador
- [ ] **Step 3:** commit `documentos do teclado e mouse`
