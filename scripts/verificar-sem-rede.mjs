#!/usr/bin/env node
/**
 * Guardrail: fails the build if the bundle or the source tree
 * reintroduces any network capability. Runs as the last step of `pnpm build`.
 */
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { scanBundle } from './lib/scan-bundle.mjs'

let failed = false

// 1. Scan the built bundle.
const bundlePath = 'dist/main.js'
if (!existsSync(bundlePath)) {
  console.error(`guardrail: ${bundlePath} not found — run the esbuild step first`)
  process.exit(1)
}
const { ok, violations } = scanBundle(readFileSync(bundlePath, 'utf8'))
if (!ok) {
  failed = true
  console.error('guardrail: forbidden network tokens in dist/main.js:')
  for (const v of violations) {
    console.error(`  line ${v.line}: [${v.token}] ${v.text}`)
  }
}

// 2. Scan the source tree for removed integrations.
//    `git grep` exits 1 when a pattern simply has no matches (fine) but exits
//    128 — or fails to spawn at all when git is missing — on a real error.
//    Those MUST fail the guardrail loudly rather than silently pass. On Windows
//    a missing `git` also surfaces as exit 1 (from the shell's "not recognized"),
//    so exit 1 only counts as "clean" when it also produced no stderr.
//    A preflight below refuses to run the scan at all unless git works here.
//    All git calls go through execFileSync (no shell) so a future needle
//    containing " & | %VAR% or a backtick can neither break nor inject.
let gitOk = true
try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: ['ignore', 'pipe', 'pipe'] })
} catch (err) {
  gitOk = false
  failed = true
  const why = err && (err.stderr || err.message) ? String(err.stderr || err.message).trim() : 'unknown error'
  console.error(`guardrail: cannot run the src/ scan — git is unavailable or this is not a work tree: ${why}`)
  console.error('guardrail: the source scan is part of the guarantee — refusing to pass without it.')
}

const SRC_FORBIDDEN = [
  'github.com/sponsors',
  'ko-fi.com',
  'getTextExtractor',
  'getAIImageAnalyzer',
  'getChsSegmenter',
  'api-server',
  'httpApiEnabled',
  'DANGER_httpHost',
  'requestUrl',
]
for (const needle of gitOk ? SRC_FORBIDDEN : []) {
  let hits = ''
  try {
    hits = execFileSync('git', ['grep', '-n', '--fixed-strings', needle, '--', 'src'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (err) {
    const stderr = err && err.stderr ? String(err.stderr).trim() : ''
    if (err && err.status === 1 && stderr === '') {
      hits = '' // git grep exits 1 with no stderr when nothing matches — clean
    } else {
      failed = true
      const why = stderr || (err && err.message ? String(err.message).trim() : 'unknown error')
      console.error(`guardrail: could not scan src/ for "${needle}" (git grep failed): ${why}`)
      console.error('guardrail: the source scan is part of the guarantee — refusing to pass without it.')
    }
  }
  if (hits.trim()) {
    failed = true
    console.error(`guardrail: "${needle}" reappeared in src/:`)
    console.error(hits.replace(/^/gm, '  '))
  }
}

if (failed) {
  console.error('\nguardrail: FAILED — see the merge rule in MANUTENCAO.md. Do not bypass.')
  process.exit(1)
}
console.log('guardrail: OK — no network surface.')
