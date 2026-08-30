/*
 * Manual mock for the `obsidian` package, used automatically by Jest for every
 * test suite (it sits in `__mocks__/` adjacent to `node_modules`).
 *
 * The real `obsidian` package ships only TypeScript type definitions - its
 * `package.json` "main" is empty - so it cannot be require()d at runtime. The
 * test suites only exercise pure helpers, so we stub the handful of runtime
 * values that `src/tools/utils.ts` imports.
 */

/**
 * Faithful re-implementation of Obsidian's `parseFrontMatterAliases`.
 * `getAliasesFromMetadata` (covered by utils-tests.ts) delegates to it.
 */
function parseFrontMatterAliases(frontmatter) {
  if (!frontmatter) return null
  const aliases = frontmatter['aliases'] ?? frontmatter['alias']
  if (aliases == null) return null
  if (Array.isArray(aliases)) {
    return aliases.map(a => String(a).trim()).filter(a => a.length > 0)
  }
  if (typeof aliases === 'string') {
    return aliases
      .split(',')
      .map(a => a.trim())
      .filter(a => a.length > 0)
  }
  return null
}

function getAllTags() {
  return []
}

class Notice {
  constructor(message) {
    this.message = message
  }
  setMessage() {
    return this
  }
  hide() {}
}

const Platform = {
  isDesktop: true,
  isMobile: false,
  isDesktopApp: true,
  isMobileApp: false,
  isWin: true,
  isMacOS: false,
  isLinux: false,
}

globalThis.activeWindow = globalThis.window

module.exports = {
  parseFrontMatterAliases,
  getAllTags,
  Notice,
  Platform,
}
