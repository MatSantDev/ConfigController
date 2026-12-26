# Perfil por jogo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ao abrir um jogo da lista, o app grava o perfil escolhido no Perfil 3 e o ativa.

**Architecture:** A lista de jogos fica no `localStorage`, ao lado da biblioteca. O processo principal só conhece os nomes dos `.exe`, vigia a lista de processos e pede a gravação à página: à janela aberta ou, sem ela, a uma janela oculta (o mesmo jeito da leitura da bateria).

**Tech Stack:** TypeScript, React 19, Electron 45, WebHID, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-26-perfil-por-jogo-design.md`

## Global Constraints

- O Perfil 3 (índice 2) é o dos jogos; os perfis 1 e 2 nunca são alterados.
- Se o Perfil 3 já estiver igual e ativo, nada é gravado.
- Ao fechar o jogo, o controle fica como está.
- Antes da primeira gravação vale o backup `backup-ultimate2-antes-de-gravar.json`.
- Sem controle ou com falha na gravação, o aviso sai pelo ícone da bandeja.
- Fora do escopo: trocar no meio do jogo, detectar jogos sozinho, voltar o perfil ao fechar.
- Textos da tela em português; nenhuma dependência nova.
- Trabalhar na branch `perfil-por-jogo`; commits sem linhas de coautoria.
- Instalado e portátil se comportam igual.

## Review Focus

- Controle ligado depois do jogo: o app tenta de novo até gravar e avisa uma vez só (Task 4).
- Janela aberta com edições não gravadas: não grava por cima e avisa (Task 3).
- Perfil apagado ou renomeado na biblioteca, ou salvo em outro modo: avisa e não grava (Tasks 2 e 3).
- Abrir a janela durante uma gravação oculta: a janela espera a gravação terminar (Task 4).
- Perfil salvo sem macros: as macros do jogo anterior saem do Perfil 3 (Task 2).

---

### Task 1: Lista de jogos

**Files:**
- Create: `src/domain/games.ts`, `src/domain/games.test.ts`
- Modify: `src/adapters/ui/library-store.ts`

**Interfaces:**
- Produces: `interface GameRule { name: string; profile: string }` (`name` é o nome do `.exe`, como `Stardew Valley.exe`; o campo se chama `name` para reusar `createStore` e `upsert`); `serializeGames(list: readonly GameRule[]): string`; `parseGames(text: string): GameRule[]`; `findRule(list: readonly GameRule[], exe: string): GameRule | undefined` (ignora maiúsculas); `gameStore` em `library-store.ts`, chave `biblioteca-jogos`.

- [ ] **Step 1: Teste**

```ts
const list = [{ name: 'Stardew Valley.exe', profile: 'Fazenda' }]
it('ida e volta', () => expect(parseGames(serializeGames(list))).toEqual(list))
it('acha sem ligar para maiúsculas', () => expect(findRule(list, 'stardew valley.EXE')).toEqual(list[0]))
it('recusa texto de outra coisa', () => expect(() => parseGames('{"x":1}')).toThrow('lista de jogos'))
it('recusa item sem perfil', () => expect(() => parseGames('{"formato":"ultimate2-jogos-1","jogos":[{"name":"a.exe"}]}')).toThrow())
```

- [ ] **Step 2:** `npx vitest run src/domain/games.test.ts` → FAIL (módulo não existe)
- [ ] **Step 3:** Implementar, no formato `{ formato: 'ultimate2-jogos-1', jogos }`, e criar `gameStore`.
- [ ] **Step 4:** Mesmo comando → PASS
- [ ] **Step 5:** Commit `lista de jogos e o perfil de cada um`

### Task 2: Gravar o perfil do jogo

**Files:**
- Modify: `src/application/config-session.ts`
- Test: `src/application/game-profile.test.ts`

**Interfaces:**
- Produces: `export const GAME_SLOT = 2`; `ConfigSession.applyGameProfile(saved: SavedProfile, beforeWrite: (current: Snapshot) => Promise<void>): Promise<{ snap: Snapshot; written: boolean }>`.

Comportamento: lê o registro de agora; `applySlot(doc, saved.slot, GAME_SLOT, saved.name)`; `cur_slot = GAME_SLOT`; valida as macros com `checkMacros` antes de gravar qualquer coisa. Compara o registro (`withChanges(...).changed`) e as macros (nome, botão, repetições, intervalo, índice e `encodeSteps` dos passos). Tudo igual: `written: false`, sem chamar `beforeWrite`. Senão chama `beforeWrite` e grava. A gravação do registro **não** pode passar por `keepSlot`, que devolveria o perfil ativo antigo; as macros vão por `replaceMacros`, depois. `beforeWrite` chama `backup()`, que usa a fila `exclusive`: não chamá-lo de dentro dela (ler e comparar em um `exclusive`, chamar `beforeWrite`, gravar em outro).

- [ ] **Step 1: Teste** (com `DemoTransport`, `FAST` e um `saved` tirado do perfil 1 da demo)

```ts
it('grava no Perfil 3 e ativa, sem tocar nos outros', async () => {
  const { snap, written } = await session.applyGameProfile(saved('Fazenda'), before)
  const doc = snap.record.toDoc()
  expect(written).toBe(true)
  expect(doc.cur_slot).toBe(2)
  expect(doc.slots[2].name).toBe('Fazenda')
  expect(doc.slots[0]).toEqual(original.slots[0])
  expect(before).toHaveBeenCalledOnce()
})
it('já igual: não grava nem pede backup', async () => { /* segunda chamada: written false, t.log sem CMD_WRITE, CMD_MACRO_WRITE e CMD_COMMIT novos */ })
it('só o perfil ativo mudou: volta para o 3', async () => { /* cur_slot=0 no t.cfg, written true, cur_slot 2 */ })
it('sem macros no perfil salvo, saem as do jogo anterior', async () => { /* aplica com macro em A, depois sem macros: total_cnt 0 */ })
it('outro modo: recusa sem gravar', async () => {
  await expect(session.applyGameProfile({ ...saved('X'), mode: 1 }, before)).rejects.toThrow('modo')
  expect(before).not.toHaveBeenCalled()
})
```

- [ ] **Step 2:** `npx vitest run src/application/game-profile.test.ts` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npx vitest run` → PASS
- [ ] **Step 5:** Commit `grava o perfil do jogo no Perfil 3 e ativa`

### Task 3: A página atende o pedido e a aba Jogos

**Files:**
- Create: `src/adapters/game.ts`, `src/adapters/game.test.ts`, `src/adapters/ui/Games.tsx`, `src/adapters/ui/App.games.test.tsx`, `electron/preload.cjs`
- Modify: `src/main.tsx`, `src/globals.d.ts`, `src/adapters/ui/App.tsx`, `src/adapters/ui/download.ts` (só se o backup precisar)

**Interfaces:**
- Consumes: `gameStore`, `findRule`, `profileStore`, `applyGameProfile`.
- Produces:
  - `type GameResult = { ok: true; written: boolean; profile: string; game: string } | { ok: false; reason: 'sem-controle' | 'falha'; message: string }`
  - `applyGame(session: ConfigSession, exe: string, needsBackup: boolean): Promise<GameResult & { snap?: Snapshot }>` em `game.ts`
  - `applyGameHidden(exe: string, needsBackup: boolean, nav?: Navigator): Promise<GameResult>`: abre o canal (prefere o que não é o receptor, mas aceita o receptor), liga o `GamepadDrain`, usa `applyGame` e fecha.
  - `window.applyGame(exe: string, needsBackup: boolean): Promise<GameResult>`: definido pela página oculta (`?jogo`) e pelo `App`.
  - `window.desktop?.setGames(names: string[]): void`, pelo preload (`contextBridge`, canal IPC `games`).

Mensagens (exatas): `O perfil "<nome>" não está mais na biblioteca.`; `Há alterações não gravadas na tela: o perfil do jogo não foi aplicado.`; sem controle: `Ligue o controle para usar o perfil do jogo.`

No `App`: sem sessão → `sem-controle`; `unsaved || macroEdited` ou `s.phase !== 'ready'` → `falha` com a mensagem acima; senão roda dentro de `run(...)` e despacha `loaded` com o `snap`.

Aba **Jogos** (`Games.tsx`): aparece só quando `window.desktop` existe, com ou sem controle. `<input type="file" accept=".exe">` (só o nome do arquivo é usado), `<select>` com os perfis da biblioteca, botão **Adicionar**, lista com **Apagar**, aviso `O que estiver no Perfil 3 do controle é substituído.`, aviso por linha quando o perfil sumiu, e `Para usar, deixe o app aberto na bandeja.` Cada mudança na lista chama `setGames`.

- [ ] **Step 1: Testes**

```ts
// game.test.ts
it('perfil sumido: avisa e não grava')          // ok false, message contém 'não está mais na biblioteca'
it('grava e diz o nome do perfil e do jogo')    // { ok: true, written: true, profile: 'Fazenda', game: 'Stardew Valley.exe' }
it('sem aparelho, a página oculta diz sem-controle') // nav.hid.getDevices devolve []
// App.games.test.tsx
it('adiciona um jogo e avisa o processo principal')  // setGames chamado com ['Stardew Valley.exe']
it('sem window.desktop não mostra a aba Jogos')
it('com edições não gravadas, applyGame recusa')     // { ok: false, reason: 'falha' }, t.cfg intacto
```

- [ ] **Step 2:** `npx vitest run src/adapters` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npx vitest run` e `npx tsc --noEmit` → PASS
- [ ] **Step 5:** Commit `aba Jogos e gravação do perfil a pedido do app`

### Task 4: Vigiar os jogos pela bandeja

**Files:**
- Create: `electron/games.mjs`, `electron/games.test.mjs`
- Modify: `electron/main.mjs`, `electron/tray.mjs`

**Interfaces:**
- Consumes: canal IPC `games`, `window.applyGame`, `GameResult`.
- Produces:
  - `parseTasklist(csv: string): string[]` (saída de `tasklist /FO CSV /NH`)
  - `nextGame(state: { seen: string[]; pending: string | null }, running: string[], listed: string[]): { seen: string[]; pending: string | null }`: um jogo da lista que aparece vira `pending`; o mais novo ganha; fechou, sai de `pending`.
  - `tray.runHidden(search: string, script: string, limitMs: number): Promise<unknown>`

Regras: a lista fica em `userData/jogos.json`; vazia, não consulta processos; consulta a cada 5 s. Há `pending`: pede a gravação à janela principal, se houver, senão a `runHidden('jogo', …, 60_000)`. `ok`: limpa `pending`; se `written`, avisa `Perfil "<perfil>" no controle` / `<jogo>`. Falha: mantém `pending`, tenta de novo na próxima volta e avisa só na primeira vez de cada jogo. `needsBackup` é verdadeiro até a primeira resposta com `written: true` desta execução.

A janela oculta é uma só: a bateria não lê durante a gravação; a gravação interrompe uma leitura de bateria; `windowOpened` **não** destrói uma gravação em andamento e `openWindow` espera ela terminar antes de criar a janela. A janela principal e a oculta recebem o `preload.cjs`.

- [ ] **Step 1: Testes**

```js
it('lê os nomes do tasklist', () => expect(parseTasklist('"Stardew Valley.exe","10","Console","1","5 K"\r\n')).toEqual(['Stardew Valley.exe']))
it('jogo que abre fica pendente, sem ligar para maiúsculas')
it('jogo já visto não repete')
it('jogo fechado antes de gravar sai de pendente')
it('dois jogos: vale o último que abriu')
```

- [ ] **Step 2:** `npx vitest run electron` → FAIL
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npx vitest run` → PASS
- [ ] **Step 5:** Commit `bandeja aplica o perfil quando o jogo abre`

### Task 5: Documentar, gerar e conferir no controle

**Files:**
- Modify: `README.md`, `docs/ARQUITETURA.md`, `docs/PLANEJAMENTO.md`, `package.json` (versão `0.16.0`), `package-lock.json`

- [ ] **Step 1:** Documentar a aba Jogos, o Perfil 3 reservado e, na tabela "Situação", o que foi conferido no controle.
- [ ] **Step 2:** `npm test` e `npm run dist` → PASS, com os dois `.exe` em `release/`
- [ ] **Step 3:** Instalar a versão nova (fecha e reabre o app).
- [ ] **Step 4:** Um teste real: cadastrar o Stardew Valley, abrir o jogo com a janela fechada e conferir o aviso e as luzes de perfil.
- [ ] **Step 5:** Commit `perfil por jogo (0.16.0)`. Publicar a release só quando pedido.
