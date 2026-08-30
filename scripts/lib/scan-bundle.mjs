/**
 * Static "no network" scanner for the Omnisearch Papão bundle.
 * Pure function: takes source text, returns { ok, violations }.
 */

// Tokens that must never appear in the built bundle.
const FORBIDDEN = [
  { token: 'createServer', re: /\bcreateServer\b/ },
  { token: 'http.request', re: /\bhttp\.request\b/ },
  { token: 'https.request', re: /\bhttps\.request\b/ },
  { token: 'XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { token: 'WebSocket', re: /\bnew\s+WebSocket\b/ },
  { token: 'EventSource', re: /\bnew\s+EventSource\b/ },
  { token: 'sendBeacon', re: /\bsendBeacon\b/ },
  // A genuine global `fetch(...)` call. The negative lookahead excludes a
  // *method definition* named `fetch` — `fetch(params){ ... }` — which is how
  // minisearch's SearchableMap prototype method appears in the minified bundle
  // (`}fetch(t,r){...}`). A real call is never immediately followed by `){`.
  { token: 'fetch(', re: /(^|[^.\w])fetch\s*\((?![^()]*\)\s*\{)/ },
]

// require()/import of Node network modules.
const NET_MODULES = ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns']
for (const m of NET_MODULES) {
  FORBIDDEN.push({
    token: `require:${m}`,
    re: new RegExp(`require\\(\\s*["'](?:node:)?${m}["']\\s*\\)`),
  })
  FORBIDDEN.push({
    token: `import:${m}`,
    re: new RegExp(`from\\s*["'](?:node:)?${m}["']`),
  })
}

/**
 * Known-benign substrings. A line that matches a FORBIDDEN regex but also
 * contains one of these is ignored. Each entry MUST carry a reason.
 */
const ALLOWLIST = [
  { needle: 'dexie.org', reason: 'Dexie error-message URLs are plain strings' },
  { needle: 'SearchableMap', reason: 'minisearch internal .fetch() method' },
]

export function scanBundle(text) {
  const violations = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const allow = ALLOWLIST.find(a => line.includes(a.needle))
    for (const f of FORBIDDEN) {
      if (f.re.test(line)) {
        if (allow) continue
        violations.push({ token: f.token, line: i + 1, text: line.trim().slice(0, 200) })
      }
    }
  }
  return { ok: violations.length === 0, violations }
}
