import {
  applyFilenameRegexBoost,
  compileFilenameRegex,
} from '../search/filename-regex'

describe('compileFilenameRegex', () => {
  it('disables an empty pattern', () => {
    expect(compileFilenameRegex('')).toEqual({ regex: null, error: null })
  })

  it('matches a literal plus at the start without case sensitivity', () => {
    const { regex, error } = compileFilenameRegex('^\\+')
    expect(error).toBeNull()
    expect(regex?.test('+ Ideia')).toBe(true)
    expect(regex?.test('Ideia + importante')).toBe(false)
  })

  it('reports invalid syntax without throwing', () => {
    expect(compileFilenameRegex('(').regex).toBeNull()
    expect(compileFilenameRegex('(').error).toBe('Invalid regular expression.')
  })

  it('rejects overly long patterns', () => {
    expect(compileFilenameRegex('a'.repeat(129)).error).toContain('128')
  })

  it('rejects nested and excessive repetition', () => {
    expect(compileFilenameRegex('(a+)+$').error).toContain('repetition')
    expect(compileFilenameRegex('a*a*a*').error).toContain('repetition')
  })

  it('accepts a bounded alternation without repetition', () => {
    const result = compileFilenameRegex('^(Ideia|Projeto)')
    expect(result.error).toBeNull()
    expect(result.regex?.test('projeto novo')).toBe(true)
  })

  it('boosts only the filename without its folder or extension', () => {
    const { regex } = compileFilenameRegex('^\\+')
    expect(applyFilenameRegexBoost(2, 'folder/+ Ideia.md', regex, 3)).toBe(6)
    expect(applyFilenameRegexBoost(2, 'folder/Ideia + nota.md', regex, 3)).toBe(2)
    expect(applyFilenameRegexBoost(2, 'folder/+ Ideia.md', regex, 1)).toBe(2)
    expect(applyFilenameRegexBoost(2, 'folder/+ Ideia.md', regex, 0.5)).toBe(1)
  })
})
