#!/usr/bin/env node
/**
 * Guardrail: fails the build if the bundle or the source tree
 * reintroduces any network capability. Runs as the last step of `pnpm build`.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { scanBundle, scanSource } from './lib/scan-bundle.mjs'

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

// 2. Scan every relevant source file directly from disk. This deliberately
//    includes untracked files and also works in source archives without .git.
const REMOVED_INTEGRATIONS = [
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

function walk(directory) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...walk(path))
    else files.push(path)
  }
  return files
}

const sourceFiles = [
  ...walk('src'),
  ...walk('assets'),
].filter(path => ['.css', '.js', '.mjs', '.svelte', '.ts'].includes(extname(path)))

for (const path of sourceFiles) {
  const source = readFileSync(path, 'utf8')
  const sourceScan = scanSource(source)
  const networkScan = scanBundle(source)
  const violations = [...sourceScan.violations, ...networkScan.violations]

  for (const needle of REMOVED_INTEGRATIONS) {
    let index = source.indexOf(needle)
    while (index >= 0) {
      const prefix = source.slice(0, index)
      const line = prefix.split(/\r?\n/).length
      violations.push({ token: needle, line, text: needle })
      index = source.indexOf(needle, index + needle.length)
    }
  }

  if (violations.length) {
    failed = true
    console.error(`guardrail: prohibited source patterns in ${relative('.', path)}:`)
    for (const violation of violations) {
      console.error(`  line ${violation.line}: [${violation.token}] ${violation.text}`)
    }
  }
}

if (failed) {
  console.error('\nguardrail: FAILED — see the merge rule in MANUTENCAO.md. Do not bypass.')
  process.exit(1)
}
console.log('guardrail: OK — no prohibited direct network APIs, remote resources, or unsafe HTML sinks detected.')
