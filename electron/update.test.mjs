import { isPortable, updateLabel } from './update.mjs'

it('reconhece o portátil', () => {
  expect(isPortable({})).toBe(false)
  expect(isPortable({ PORTABLE_EXECUTABLE_FILE: 'C:/a.exe' })).toBe(true)
})

it('o menu acompanha o andamento', () => {
  expect(updateLabel({ status: 'idle' })).toBe('Procurar atualização')
  expect(updateLabel({ status: 'downloading', version: '1.2.0' })).toBe('Baixando a versão 1.2.0…')
  expect(updateLabel({ status: 'ready', version: '1.2.0' })).toBe('Reiniciar para atualizar (1.2.0)')
  expect(updateLabel({ status: 'available', version: '1.2.0' })).toBe('Baixar a versão 1.2.0')
})
