import { findRule, parseGames, serializeGames } from './games'

const list = [{ name: 'Stardew Valley.exe', profile: 'Fazenda' }]

it('ida e volta', () => expect(parseGames(serializeGames(list))).toEqual(list))

it('acha sem ligar para maiúsculas', () => expect(findRule(list, 'stardew valley.EXE')).toEqual(list[0]))

it('recusa texto de outra coisa', () => expect(() => parseGames('{"x":1}')).toThrow('lista de jogos'))

it('recusa item sem perfil', () => expect(() => parseGames('{"formato":"ultimate2-jogos-1","jogos":[{"name":"a.exe"}]}')).toThrow('lista de jogos'))
