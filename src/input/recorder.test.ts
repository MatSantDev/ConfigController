import { describe, expect, it } from 'vitest'
import { recordSteps, toSample } from './recorder'
import { readSnapshot } from './snapshot'

const snap = (press: number[] = [], axes = [0, 0, 0, 0]) =>
  readSnapshot({ mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: press.includes(i), value: press.includes(i) ? 1 : 0 })) })

describe('gravação de macro pelo controle', () => {
  it('traduz o que está apertado para os nomes do protocolo', () => {
    expect(toSample(snap([0, 8, 10, 16], [1, -1, 0.05, 0]))).toEqual({ buttons: ['A', 'Select', 'L3'], ls: [255, 0], rs: [127, 127] })
  })
  it('cada mudança vira um passo com a duração, sem o silêncio das pontas', () => {
    const idle = toSample(snap())
    const a = toSample(snap([0]))
    const steps = recordSteps([{ t: 0, ...idle }, { t: 100, ...a }, { t: 160, ...idle }, { t: 200, ...a }, { t: 230, ...idle }, { t: 900, ...idle }])
    expect(steps.map((s) => [s.ms, s.buttons])).toEqual([[60, ['A']], [40, []], [30, ['A']]])
  })
})
