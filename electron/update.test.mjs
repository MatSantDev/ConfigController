import { canUpdate, updateLabel } from './update.mjs'

it('só a versão instalada se atualiza', () => {
  expect(canUpdate({ packaged: true, env: {} })).toBe(true)
  expect(canUpdate({ packaged: true, env: { PORTABLE_EXECUTABLE_FILE: 'C:/a.exe' } })).toBe(false)
  expect(canUpdate({ packaged: false, env: {} })).toBe(false)
})

it('o menu acompanha o andamento', () => {
  expect(updateLabel({ status: 'idle' })).toBe('Procurar atualização')
  expect(updateLabel({ status: 'downloading', version: '1.2.0' })).toBe('Baixando a versão 1.2.0…')
  expect(updateLabel({ status: 'ready', version: '1.2.0' })).toBe('Reiniciar para atualizar (1.2.0)')
})
