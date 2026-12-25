import { parse, join } from 'node:path'

// acrescenta " (2)", " (3)"... até achar um nome livre, para nunca passar por cima de um backup antigo
export function freePath(path, exists) {
  const { dir, name, ext } = parse(path)
  let out = path
  for (let n = 2; exists(out); n++) out = join(dir, `${name} (${n})${ext}`)
  return out
}
