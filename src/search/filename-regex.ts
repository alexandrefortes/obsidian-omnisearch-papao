const MAX_PATTERN_LENGTH = 128
const MAX_QUANTIFIERS = 2

type GroupState = { hasQuantifier: boolean; hasAlternation: boolean }

/**
 * Conservatively reject common catastrophic-backtracking patterns before they
 * reach JavaScript's synchronous RegExp engine. Filename rules are user input
 * and run in the search path, so a pathological pattern must not freeze UI.
 */
function hasUnsafeQuantifiers(source: string): boolean {
  const groups: GroupState[] = [{ hasQuantifier: false, hasAlternation: false }]
  let quantifiers = 0
  let inCharacterClass = false
  let escaped = false

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (char === '\\') {
      escaped = true
      continue
    }
    if (char === '[') {
      inCharacterClass = true
      continue
    }
    if (char === ']' && inCharacterClass) {
      inCharacterClass = false
      continue
    }
    if (inCharacterClass) continue

    if (char === '(') {
      if (source[i + 1] === '?') {
        if (source[i + 2] === ':' || source[i + 2] === '=' || source[i + 2] === '!') {
          i += 2
        } else if (source[i + 2] === '<') {
          if (source[i + 3] === '=' || source[i + 3] === '!') {
            i += 3
          } else {
            const nameEnd = source.indexOf('>', i + 3)
            if (nameEnd !== -1) i = nameEnd
          }
        }
      }
      groups.push({ hasQuantifier: false, hasAlternation: false })
      continue
    }
    if (char === '|') {
      groups[groups.length - 1].hasAlternation = true
      continue
    }
    if (char === ')') {
      if (groups.length === 1) continue
      const group = groups.pop()!
      const next = source[i + 1]
      if (next === '*' || next === '+' || next === '?' || next === '{') {
        if (group.hasQuantifier || group.hasAlternation) return true
        quantifiers++
        groups[groups.length - 1].hasQuantifier = true
      } else if (group.hasQuantifier || group.hasAlternation) {
        groups[groups.length - 1].hasQuantifier ||= group.hasQuantifier
        groups[groups.length - 1].hasAlternation ||= group.hasAlternation
      }
      continue
    }
    if (char === '*' || char === '+' || char === '?' || char === '{') {
      quantifiers++
      groups[groups.length - 1].hasQuantifier = true
    }
  }

  return quantifiers > MAX_QUANTIFIERS
}

export type FilenameRegexResult =
  | { regex: RegExp; error: null }
  | { regex: null; error: null }
  | { regex: null; error: string }

export function compileFilenameRegex(source: string): FilenameRegexResult {
  if (!source) return { regex: null, error: null }
  if (source.length > MAX_PATTERN_LENGTH) {
    return {
      regex: null,
      error: `Pattern must be ${MAX_PATTERN_LENGTH} characters or fewer.`,
    }
  }
  if (hasUnsafeQuantifiers(source)) {
    return {
      regex: null,
      error:
        'Pattern has too many or nested repetition operators. Simplify it to keep search responsive.',
    }
  }
  try {
    return { regex: new RegExp(source, 'i'), error: null }
  } catch {
    return { regex: null, error: 'Invalid regular expression.' }
  }
}

export function applyFilenameRegexBoost(
  score: number,
  path: string,
  regex: RegExp | null,
  weight: number
): number {
  if (!regex || weight === 1) return score
  const filename = path.split('/').pop() ?? path
  const extensionIndex = filename.lastIndexOf('.')
  const basename = extensionIndex > 0 ? filename.slice(0, extensionIndex) : filename
  return regex.test(basename) ? score * weight : score
}
