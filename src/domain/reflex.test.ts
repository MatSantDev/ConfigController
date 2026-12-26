import { IDLE_REFLEX, reflexStep, type Reflex, type ReflexEvent } from './reflex'

const run = (events: ReflexEvent[], from: Reflex = IDLE_REFLEX) => events.reduce(reflexStep, from)
const lit: ReflexEvent[] = [{ type: 'start' }, { type: 'released' }, { type: 'lit', target: 'A', t: 1000 }]

it('acerto guarda o tempo e espera soltar', () => {
  const s = run([...lit, { type: 'press', ids: ['A'], t: 1230 }])
  expect(s).toMatchObject({ phase: 'release', times: [230], misses: 0, target: null })
})

it('botão ainda apertado não começa a rodada nem conta', () => {
  expect(run([{ type: 'start' }, { type: 'press', ids: ['A'], t: 5 }])).toMatchObject({ phase: 'release', early: false, times: [] })
})

it('apertar antes da hora repete a rodada', () => {
  expect(run([{ type: 'start' }, { type: 'released' }, { type: 'press', ids: ['A'], t: 5 }])).toMatchObject({ phase: 'release', early: true, times: [] })
})

it('errado soma um erro e a rodada continua; certo junto com errado também é erro', () => {
  const s = run([...lit, { type: 'press', ids: ['B'], t: 1100 }, { type: 'press', ids: ['A', 'X'], t: 1200 }])
  expect(s).toMatchObject({ phase: 'lit', misses: 2, times: [] })
  expect(reflexStep(s, { type: 'press', ids: ['A'], t: 1400 }).times).toEqual([400])
})

it('acaba no quinto acerto, e cancelar volta ao começo', () => {
  const round: ReflexEvent[] = [{ type: 'released' }, { type: 'lit', target: 'B', t: 0 }, { type: 'press', ids: ['B'], t: 200 }]
  const s = run([{ type: 'start' }, ...round, ...round, ...round, ...round, ...round])
  expect(s).toMatchObject({ phase: 'done', times: [200, 200, 200, 200, 200] })
  expect(run([...lit, { type: 'cancel' }])).toEqual(IDLE_REFLEX)
  // o resultado não some por trocar de janela depois do fim
  expect(reflexStep(s, { type: 'cancel' })).toBe(s)
})
