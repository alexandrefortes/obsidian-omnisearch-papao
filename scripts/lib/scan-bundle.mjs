/**
 * Static "no network" scanner for the Omnisearch Papão bundle.
 * Pure function: takes source text, returns { ok, violations }.
 *
 * Threat model: this catches the *accidental* reintroduction of a network
 * call — a careless edit, a dependency bump, a `git merge upstream/master`.
 * It is NOT trying to stop a malicious committer who controls src/ and can
 * obfuscate (`window["fet"+"ch"]`, aliasing, string concat).
 */

// Tokens that must never appear in the built bundle.
const FORBIDDEN = [
  // http/https/http2 server entry points. `createSecureServer` is http2's
  // TLS variant and must be caught too.
  { token: 'createServer', re: /\bcreate(?:Secure)?Server\b/ },
  { token: 'http.request', re: /\bhttp\.request\b/ },
  { token: 'https.request', re: /\bhttps\.request\b/ },
  { token: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  // `new WebSocket(...)`, `new (WebSocket)(...)`, `new(WebSocket)(...)`.
  { token: 'WebSocket', re: /\bnew\s*\(?\s*WebSocket\b/ },
  { token: 'EventSource', re: /\bnew\s*\(?\s*EventSource\b/ },
  { token: 'sendBeacon', re: /\bsendBeacon\b/ },
  // Obsidian's own HTTP client — `import { requestUrl } from 'obsidian'` then
  // `requestUrl({url})` (it even bypasses CORS). `obsidian` is an esbuild
  // external, so this should never reach dist/main.js; if it does, the fork
  // is not network-free. Catch both the call and the named import.
  { token: 'requestUrl', re: /\brequestUrl\s*\(/ },
  { token: 'requestUrl', re: /\brequestUrl\b[^\n]*\bfrom\s*["']obsidian["']/ },
  // A genuine global `fetch(...)` call. The negative lookahead excludes a
  // *method definition* named `fetch` — `fetch(params){ ... }` — which is how
  // minisearch's SearchableMap prototype method appears in the minified bundle
  // (`}fetch(t,r){...}`). A real call is never immediately followed by `){`.
  // The `[^.\w]` guard also deliberately lets `this._tree.fetch(...)` through.
  { token: 'fetch(', re: /(^|[^.\w])fetch\s*\((?![^()]*\)\s*\{)/ },
  // ...but an explicit global receiver IS a real network call. These three are
  // the only receivers that reach the network; other `.fetch(` stays allowed.
  { token: 'global.fetch(', re: /\b(?:globalThis|window|self)\.fetch\s*\(/ },
]

// require()/import of Node network modules — static, dynamic, and side-effect.
const NET_MODULES = ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns']
for (const m of NET_MODULES) {
  const spec = `["'](?:node:)?${m}["']`
  FORBIDDEN.push({
    token: `require:${m}`,
    re: new RegExp(`\\brequire\\(\\s*${spec}\\s*\\)`),
  })
  // `import x from "http"`, `export ... from "http"`
  FORBIDDEN.push({
    token: `import:${m}`,
    re: new RegExp(`\\bfrom\\s*${spec}`),
  })
  // dynamic `import("http")`
  FORBIDDEN.push({
    token: `import:${m}`,
    re: new RegExp(`\\bimport\\s*\\(\\s*${spec}`),
  })
  // side-effect `import "node:net"` (no `from`)
  FORBIDDEN.push({
    token: `import:${m}`,
    re: new RegExp(`\\bimport\\s+${spec}`),
  })
}

/**
 * Known-benign substrings, SCOPED to a single FORBIDDEN token.
 *
 * Each entry is { needle, token, reason }. A line is exempt from ONE token's
 * check only when `f.token === entry.token` AND the line contains `needle`.
 * An entry never silences any other token, and never silences a whole line.
 *
 * Rules for adding an entry:
 *   1. Name the exact token it exempts (`token`).
 *   2. Give a concrete reason.
 *   3. Add a PAIRED test proving that a genuinely dangerous line which also
 *      contains the same `needle` STILL fails on that token.
 *
 * Currently empty. The two historical entries (`dexie.org`, `SearchableMap`)
 * matched nothing in dist/main.js — `SearchableMap` is mangled by the build,
 * and the only real `fetch(` is minisearch's `}fetch(t,r){` method, already
 * handled by the regex lookahead — yet each silenced its entire (up to
 * ~189,000-char) line for every token. They guarded nothing.
 */
const ALLOWLIST = []

const SOURCE_FORBIDDEN = [
  { token: 'svelte:@html', re: /\{@html\b/ },
  { token: 'DOMParser', re: /\bDOMParser\b/ },
  { token: 'innerHTML', re: /\binnerHTML\b/ },
  { token: 'outerHTML', re: /\bouterHTML\b/ },
  { token: 'insertAdjacentHTML', re: /\binsertAdjacentHTML\b/ },
  { token: 'eval', re: /(^|[^.\w])eval\s*\(/ },
  { token: 'new Function', re: /\bnew\s+Function\s*\(/ },
  { token: 'iframe', re: /<iframe\b|createElement\(\s*["']iframe["']/i },
  {
    token: 'remote-resource',
    re: /(?:\bsrc\s*=|\burl\s*\()\s*["']?https?:\/\//i,
  },
  { token: 'icon-folder-hook', re: /obsidian-icon-folder|icon-utils/ },
]

function scanWithRules(text, rules) {
  const violations = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    for (const rule of rules) {
      const match = rule.re.exec(line)
      if (!match) continue
      violations.push({
        token: rule.token,
        line: i + 1,
        column: match.index + 1,
        offset: match.index,
        match: match[0].trim(),
        text: line.trim(),
      })
    }
  }
  return { ok: violations.length === 0, violations }
}

export function scanSource(text) {
  return scanWithRules(text, SOURCE_FORBIDDEN)
}

export function scanBundle(text) {
  const violations = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    for (const f of FORBIDDEN) {
      const m = f.re.exec(line)
      if (!m) continue
      const exempt = ALLOWLIST.some(
        a => a.token === f.token && line.includes(a.needle)
      )
      if (exempt) continue
      const idx = m.index
      const start = Math.max(0, idx - 80)
      const end = Math.min(line.length, idx + m[0].length + 80)
      let snippet = line.slice(start, end).trim()
      if (start > 0) snippet = '…' + snippet
      if (end < line.length) snippet = snippet + '…'
      violations.push({
        token: f.token,
        line: i + 1,
        column: idx + 1,
        offset: idx,
        match: m[0].trim(),
        text: snippet,
      })
    }
  }
  return { ok: violations.length === 0, violations }
}
