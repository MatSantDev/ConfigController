// As respostas do controle só são casadas pelo número do comando: duas operações ao mesmo tempo se misturam.
export function createQueue() {
  let last: Promise<unknown> = Promise.resolve()
  return <T>(job: () => Promise<T>): Promise<T> => {
    const next = last.then(job, job)
    last = next.catch(() => {})
    return next
  }
}
