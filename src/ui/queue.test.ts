import { describe, expect, it } from 'vitest'
import { createQueue } from './queue'

describe('createQueue', () => {
  it('roda uma operação de cada vez, mesmo depois de uma falha', async () => {
    const q = createQueue()
    const log: string[] = []
    const job = (name: string, ms: number, fail = false) => q(async () => {
      log.push(`início ${name}`)
      await new Promise((r) => setTimeout(r, ms))
      log.push(`fim ${name}`)
      if (fail) throw new Error(name)
      return name
    })
    const a = job('a', 10, true)
    const b = job('b', 0)
    await expect(a).rejects.toThrow('a')
    expect(await b).toBe('b')
    expect(log).toEqual(['início a', 'fim a', 'início b', 'fim b'])
  })
})
