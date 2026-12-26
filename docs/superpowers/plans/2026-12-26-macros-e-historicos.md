# Linha do tempo, prévia, reflexo, drift e diário Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar na 0.20.0 a linha do tempo das macros, a prévia, o teste de reflexo, o histórico de drift e o diário de jogo.

**Architecture:** Cada cálculo vira função pura e testada em `src/domain` ou `electron`; as telas só desenham. A linha do tempo edita a mesma lista `Step[]` de hoje, então gravação, biblioteca e aviso de saída não mudam. O diário aproveita a volta de 5 s da vigia de jogos.

**Tech Stack:** TypeScript, React 19, Electron 45, Vitest. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-26-macros-e-historicos-design.md`

## Global Constraints

- Nada aqui escreve no controle. `planMacro`, `encodeSteps` e `ConfigSession` não são alterados.
- Limites do passo: 0 a 65535 ms, no máximo 200 passos. Pelo arrasto, a duração vai de 10 a 65535.
- Abrir, dar zoom, ver a prévia ou clicar num bloco não marca a macro como editada.
- Textos em português. Commits sem linhas de coautoria.
- Branch `macros-e-historicos`, um commit por tarefa. `main` só depois do ok do usuário.
- Não pedir baterias de teste no controle: conferir com o controle simulado.

## Review Focus

- Arrasto interrompido (Esc, `pointercancel`, macro trocada no meio): os passos ficam como estavam (Task 2).
- Macro que repete com todos os passos e o intervalo em 0 ms: a prévia não trava a tela (Task 3).
- Botão ainda apertado quando a rodada de reflexo começa, ou janela sem foco: não conta como acerto (Task 4).
- PC suspenso com o jogo aberto: o tempo dormindo não entra no diário (Task 6).
- `diario.json` ou histórico de drift ilegível: guarda uma cópia e recomeça, sem quebrar a tela (Tasks 5 e 6).

## Revisões

1. Em cada tarefa: teste falhando, código, testes da área, `npx tsc --noEmit` e leitura do diff antes do commit.
2. Depois da Task 3: revisão das macros, a parte de maior risco, e conferência na tela nos dois layouts,
   nos dois temas e com a janela estreita, antes de seguir.
3. No fim (Task 7): revisão da branch inteira, suíte completa, build e teste no app instalado.

---

### Task 1: Contas da linha do tempo

**Files:** Create `src/domain/timeline.ts`, `src/domain/timeline.test.ts`

**Interfaces — Produces:**
- `MIN_BLOCK = 28` (px), `SNAP = 10` (ms)
- `layout(steps: readonly Step[], pxPerMs: number): { x: number; width: number }[]`
- `fitScale(steps: readonly Step[], width: number): number` (px por ms; lista vazia, tudo em 0 ms ou largura 0 devolve 1)
- `resized(ms: number, dx: number, pxPerMs: number): number`
- `dropIndex(blocks: { x: number; width: number }[], from: number, center: number): number` (posição final do bloco, pelo centro dele)
- `moveTo<T>(list: readonly T[], from: number, to: number): T[]`
- `headX(blocks, steps, index: number, offset: number): number` (posição do marcador, proporcional dentro do bloco)

- [ ] **Step 1: Testes** em `timeline.test.ts`:

```ts
const s = (ms: number): Step => ({ ms, buttons: [], ls: [127, 127], rs: [127, 127] })
expect(layout([s(100), s(10), s(200)], 1)).toEqual([{ x: 0, width: 100 }, { x: 100, width: 28 }, { x: 128, width: 200 }])
expect(resized(50, 23, 1)).toBe(70)
expect(resized(53, 0, 1)).toBe(53)        // sem arrastar, um tempo gravado não é arredondado
expect(resized(50, -500, 1)).toBe(10)
expect(resized(65530, 100, 1)).toBe(65535)
expect(moveTo(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
const blocks = layout([s(100), s(100), s(100)], 1)
expect(dropIndex(blocks, 0, 160)).toBe(1)
expect(dropIndex(blocks, 2, -40)).toBe(0)
expect(headX(blocks, [s(100), s(100), s(100)], 1, 50)).toBe(150)
expect(headX(layout([s(0)], 1), [s(0)], 0, 0)).toBe(0)
expect(Number.isFinite(fitScale([s(0)], 500))).toBe(true)
```

- [ ] **Step 2:** `npx vitest run src/domain/timeline.test.ts` — falha: módulo inexistente.
- [ ] **Step 3:** Implementar. **Step 4:** Rodar de novo — passa.
- [ ] **Step 5:** Commit `contas da linha do tempo das macros`.

### Task 2: Linha do tempo na tela

**Files:**
- Create: `src/adapters/ui/StepEditor.tsx` (ações e controles do passo aberto, tirados de `MacroSteps.tsx`), `src/adapters/ui/Timeline.tsx`, `src/adapters/ui/Timeline.test.tsx`, `src/adapters/ui/styles/timeline.css`
- Modify: `src/adapters/ui/MacroSteps.tsx`, `src/adapters/ui/Macros.tsx`, `src/adapters/ui/styles/index.css`

**Interfaces:**
- Consumes: Task 1.
- Produces: `StepEditor({ step, index, count, setSteps, onOpen, capturing, onCapture })`; `pressed(step: Step): string[]` exportada de `StepEditor.tsx`; `Timeline(props: StepsProps & { disabled: boolean; head: { index: number; offset: number } | null })`, com `StepsProps` sendo a `Props` de hoje do `MacroSteps`.

Decisões:
- Bloco é `<button>` com o mesmo nome de hoje (`Passo 1: B, 50 ms`) e `aria-expanded`; assim os testes atuais valem para as duas vistas.
- A borda de duração é irmã do botão (`data-edge`), não filha.
- Durante o arrasto só muda um estado local; `setSteps` é chamado uma vez, ao soltar. Menos de 4 px é clique.
- Arrasto com `setPointerCapture`. `Escape`, `pointercancel`, troca de `steps` por fora ou `disabled` cancelam.
- Os blocos não são controles de formulário para o ponteiro: `disabled` (gravando ou app ocupado) é conferido no código, porque o `<fieldset disabled>` não segura a borda.
- Escolha da vista em `localStorage['macro-vista']`: `linha` (padrão) ou `lista`.
- Zoom multiplica a escala por 1,5; "Ajustar à tela" usa `fitScale`.

- [ ] **Step 1: Testes** em `Timeline.test.tsx`, com `pxPerMs` 1 pelo zoom inicial de um contêiner sem largura (jsdom), e estes casos:
  - `arrastar a borda muda a duração uma vez só`: 40 px na borda de 50 ms; `setSteps` 1 vez, passo em 90 ms.
  - `arrastar o bloco muda a ordem`; o passo aberto continua sendo o mesmo.
  - `Esc no meio do arrasto não muda nada`; `pointercancel não muda nada`; ambos com `setSteps` 0 vezes.
  - `mexer 2 px é clique`: abre o passo, `setSteps` 0 vezes.
  - `Alt+seta move e Shift+seta muda 10 ms`; `desabilitada ignora arrasto e teclado`.
  - Em `App.features.test.tsx`: `trocar de vista não marca a macro como editada` (sair da aba não pergunta) e `a vista escolhida fica guardada`.
- [ ] **Step 2:** Rodar — falha. **Step 3:** Extrair `StepEditor` sem mudar comportamento e rodar os testes de `App.*` — passam.
- [ ] **Step 4:** Implementar `Timeline` e o botão de vista. **Step 5:** Rodar `Timeline.test.tsx` e `App.*` — passam.
- [ ] **Step 6:** Commit `linha do tempo das macros, com arrasto de ordem e duração`.

### Task 3: Prévia no desenho

**Files:**
- Create: `src/domain/macro-preview.ts`, `src/domain/macro-preview.test.ts`, `src/adapters/ui/MacroPreview.tsx`, `src/adapters/ui/MacroPreview.test.tsx`
- Modify: `src/adapters/ui/Pad.tsx` (id do recorte por `useId`: hoje é fixo e só permite um desenho na página), `src/adapters/ui/Macros.tsx`, `src/adapters/ui/styles/timeline.css`

**Interfaces — Produces:**
- `playAt(steps: readonly Step[], cycles: Cycles, intervalMs: number, elapsed: number): { index: number; offset: number } | 'pause' | 'end'`
- `stepInput(step: Step): LiveInput`: `LT`/`RT` viram 1; eixo `127` vira 0, os outros `(v - 127.5) / 127.5`
- `MacroPreview({ steps, cycles, intervalMs, onHead })`; avisa a posição por `onHead(head | null)`

Decisões: o intervalo só existe entre repetições. Passo de 0 ms é pulado. Duração total 0 devolve `'end'` mesmo em `loop`. A prévia para se a macro, a lista, as repetições ou o intervalo mudarem, ao gravar jogando e ao sair da aba. O marcador é movido por `ref`, sem redesenhar os blocos a cada quadro.

- [ ] **Step 1: Testes**

```ts
const two = [s(100), s(50)]
expect(playAt(two, 1, 0, 0)).toEqual({ index: 0, offset: 0 })
expect(playAt(two, 1, 0, 120)).toEqual({ index: 1, offset: 20 })
expect(playAt(two, 1, 30, 150)).toBe('end')
expect(playAt(two, 2, 30, 160)).toBe('pause')
expect(playAt(two, 2, 30, 190)).toEqual({ index: 0, offset: 10 })
expect(playAt(two, 'loop', 0, 150_000)).toEqual({ index: 0, offset: 0 })
expect(playAt([s(0)], 'loop', 0, 5)).toBe('end')
expect(playAt([s(0)], 'loop', 40, 5)).toBe('pause')
expect(stepInput({ ms: 1, buttons: ['A', 'LT'], ls: [127, 127], rs: [255, 0] }))
  .toEqual({ pressed: ['A'], lt: 1, rt: 0, left: [0, 0], right: [1, -1] })
```

  Na tela: `a prévia acende o botão e para no fim`; `editar um passo para a prévia`; `a prévia não escreve no controle` (`wrote(t)` falso) e `não marca a macro como editada`; `dois desenhos têm recortes com ids diferentes`.
- [ ] **Step 2:** Rodar — falha. **Step 3:** Implementar. **Step 4:** Rodar — passa.
- [ ] **Step 5:** Commit `prévia da macro no desenho`. **Step 6:** Revisão 2 (seção Revisões); corrigir antes de seguir.

### Task 4: Teste de reflexo

**Files:** Create `src/domain/reflex.ts`, `src/domain/reflex.test.ts`, `src/adapters/ui/ReflexTest.tsx`, `src/adapters/ui/ReflexTest.test.tsx`. Modify `src/adapters/ui/TestView.tsx`, `src/adapters/ui/styles/sections.css`.

**Interfaces:**
- Consumes: `Pad` com id próprio (Task 3).
- Produces: `ROUNDS = 5`; `REFLEX_BUTTONS = ['A','B','X','Y','Up','Down','Left','Right','LB','RB','LT','RT']`; `type Reflex` com `phase: 'idle' | 'release' | 'wait' | 'lit' | 'done'`, `target`, `litAt`, `times: number[]`, `misses`, `early: boolean`; `reflexStep(state: Reflex, event): Reflex`, com eventos `start`, `released`, `lit { target, t }`, `press { ids, t }`, `cancel`.

Decisões: a rodada só entra em `wait` com tudo solto. O relógio parte do quadro em que o botão acendeu. `blur` ou página oculta manda `cancel`. Recorde em `localStorage['reflexo-recorde']`, pela melhor **média** de 5, e só com zero erros. O desenho usa a saída que o controle manda: um aviso diz que botão remapeado vale pelo novo.

- [ ] **Step 1: Testes** de `reflexStep`: acerto guarda `t - litAt`; apertar em `wait` volta a `release` com `early` e sem tempo novo; errado soma `misses` e segue em `lit`; certo e errado juntos valem como erro; depois do 5º acerto fica `done`; `press` em `release` não faz nada; `cancel` volta a `idle`. Na tela: `5 rodadas mostram a média e o recorde`, `perder o foco cancela`, `sem controle o botão fica desligado`.
- [ ] **Step 2:** Rodar — falha. **Step 3:** Implementar. **Step 4:** Rodar — passa.
- [ ] **Step 5:** Commit `teste de reflexo`.

### Task 5: Histórico de drift

**Files:** Create `src/domain/drift-log.ts`, `src/domain/drift-log.test.ts`, `src/adapters/ui/DriftHistory.tsx`. Modify `src/adapters/ui/StickTest.tsx`, `src/adapters/ui/StickTest.test.tsx`, `src/adapters/ui/styles/sections.css`.

**Interfaces — Produces:**
- `interface DriftEntry { t: number; left: number; right: number; dead: { left: number; right: number } | null }` (desvios de 0 a 1)
- `addDrift(list, entry): DriftEntry[]` (guarda as 200 mais novas), `parseDrift(text): DriftEntry[]` (lança se inválido), `serializeDrift(list)`
- `comparable(entry): boolean`: só com `dead` conhecido e zero dos dois lados
- `TOUCHED = 0.5`
- Chave `historico-drift`, com cópia em `historico-drift-ilegivel`

Decisões: sem conexão a zona morta é desconhecida; a medição é guardada, marcada como "zona morta desconhecida". O gráfico só aparece com 2 medições comparáveis. Não dizer que "piorou": mostrar os números, porque uma medição varia sozinha.

- [ ] **Step 1: Testes**: limite de 200; `parseDrift` recusa texto estranho; `comparable` falso com `dead` nulo ou 17. Na tela: `medir guarda uma linha com data`; `desvio de 60% avisa e não guarda`; `com zona morta 17 a linha sai marcada`; `apagar tira só aquela`; `histórico ilegível não quebra a tela e guarda a cópia`.
- [ ] **Step 2:** Rodar — falha. **Step 3:** Implementar. **Step 4:** Rodar — passa.
- [ ] **Step 5:** Commit `histórico de drift dos analógicos`.

### Task 6: Diário de jogo

**Files:**
- Create: `electron/play-log.mjs`, `electron/play-log.test.mjs`, `src/domain/play-log.ts`, `src/domain/play-log.test.ts`, `src/adapters/ui/GameDiary.tsx`
- Modify: `electron/games.mjs` (parâmetro `onSeen`), `electron/games.test.mjs`, `electron/main.mjs`, `electron/preload.cjs`, `src/globals.d.ts`, `src/adapters/ui/Games.tsx`, `src/adapters/ui/App.games.test.tsx`, `src/adapters/ui/styles/games.css`

**Interfaces — Produces:**
- `PlaySession = { game: string; from: number; to: number; drop: number | null }`
- `play-log.mjs`: `GAP = 2 * 60_000`; `addSeen(log, t, names, runs): PlaySession[]`; `batteryDrop(runs, from, to): number | null`; `createPlayLog({ file, runs, now })` com `seen(names)`, `flush()`, `list()`
- `createGameWatcher({ …, onSeen = () => {} })`, chamado a cada lista de processos lida
- `window.desktop.diary(): Promise<PlaySession[]>` (canal `diary`)
- `src/domain/play-log.ts`: `summarize(sessions, now): { game: string; total: number; week: number; last: number; dropPerHour: number | null }[]`, do mais recente ao mais antigo

Decisões:
- Buraco maior que `GAP` abre outra sessão. São 2 min porque gravar o perfil pode segurar a vigia por até 60 s.
- `drop` é guardado na sessão: o registro da bateria só vive 30 dias. É `null` com alguma subida, sem nenhuma queda (cabo ligado), com menos de 2 leituras ou com menos de 20 min cobertos.
- `summarize` soma `drop` e horas só das sessões com `drop` conhecido; a semana corta a sessão que começou antes dela.
- Grava ao abrir e fechar jogo, a cada 1 min com jogo aberto e em `before-quit`; escreve num temporário e renomeia. Arquivo ilegível vira `diario-ilegivel.json`. Guarda 1 ano.
- O nome bonito vem da lista de jogos; fora dela, o `.exe` sem a extensão. Dois jogos abertos contam os dois.

**Risco conhecido:** com a janela fechada, a leitura da bateria ignora o receptor 2.4G (`readBattery`), que responde mesmo com o controle desligado. Jogando sem fio a bateria pode ficar em "—".

- [ ] **Step 1: Testes** do processo principal: duas voltas de 5 s dão uma sessão; volta 3 min depois dá outra; dois jogos, duas sessões; `batteryDrop` 80→77→74 em 30 min dá 6, com subida no meio, nível parado ou uma leitura só dá `null`; `createPlayLog` com arquivo quebrado começa vazio e guarda a cópia; a vigia chama `onSeen` mesmo quando `apply` falha.
- [ ] **Step 2: Testes** da página: sessão que atravessa o corte de 7 dias conta só a parte de dentro; `dropPerHour` ignora sessões com `null`; na aba Jogos aparecem o tempo e "—"; sem nenhuma sessão, um aviso curto.
- [ ] **Step 3:** Rodar — falha. **Step 4:** Implementar. **Step 5:** Rodar — passa.
- [ ] **Step 6:** Só leitura, sem pedir nada ao usuário: se o receptor estiver ligado, ver o que ele responde para a bateria. Se der para separar controle ligado de desligado, passar a ler por ele; se não, manter e escrever o limite na tela e no README.
- [ ] **Step 7:** Commit `diário de jogo com tempo e bateria`.

### Task 7: Fechamento da 0.20.0

**Files:** Modify `README.md`, `docs/ARQUITETURA.md`, `docs/PLANEJAMENTO.md`, `package.json`, `package-lock.json`.

- [ ] **Step 1:** Documentação e versão 0.20.0.
- [ ] **Step 2:** Revisão da branch inteira por um revisor que não escreveu o código; corrigir e testar de novo.
- [ ] **Step 3:** Em paralelo: `npx vitest run --shard=1/2`, `--shard=2/2` e `npm run dist`. Tudo passa.
- [ ] **Step 4:** Instalar pelo terminal do app (`/S --force-run`) e conferir: versão, macros e abas novas, e um processo de teste cadastrado aparecendo no diário (tirado da lista depois).
- [ ] **Step 5:** Commit `macros em linha do tempo e históricos (0.20.0)` e pedir o ok para juntar na `main`.
