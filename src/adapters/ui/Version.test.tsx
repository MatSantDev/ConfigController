import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import pkg from '../../../package.json'
import { Version } from './Version'

it('mostra a versão do package.json e a hora do build', () => {
  render(<Version />)
  expect(screen.getByTitle('Versão e data do build')).toHaveTextContent(new RegExp(`^v${pkg.version.replaceAll('.', '\\.')} · \\d\\d/\\d\\d \\d\\d:\\d\\d$`))
})
