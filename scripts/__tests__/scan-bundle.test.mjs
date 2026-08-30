import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanBundle, scanSource } from '../lib/scan-bundle.mjs'

test('clean bundle passes', () => {
  const src = `function search(q){ return index.search(q) }\n// SearchableMap.fetch is fine\nmap.fetch(x)`
  const { ok, violations } = scanBundle(src)
  assert.equal(ok, true)
  assert.deepEqual(violations, [])
})

test('detects http.createServer', () => {
  const { ok, violations } = scanBundle(`const s = http.createServer(cb)`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'createServer'))
})

test('detects require("node:http")', () => {
  const { ok } = scanBundle(`const h = require("node:http")`)
  assert.equal(ok, false)
})

test('detects a real fetch( call', () => {
  const { ok, violations } = scanBundle(`await fetch("https://example.com")`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'fetch('))
})

test('ignores method .fetch( such as minisearch SearchableMap.fetch', () => {
  const { ok } = scanBundle(`this._tree.fetch(node); a.fetch (b)`)
  assert.equal(ok, true)
})

test('detects XMLHttpRequest / WebSocket / sendBeacon / EventSource', () => {
  for (const s of [
    `new XMLHttpRequest()`,
    `new WebSocket("ws://x")`,
    `navigator.sendBeacon("/x")`,
    `new EventSource("/x")`,
  ]) {
    assert.equal(scanBundle(s).ok, false, s)
  }
})

test('ignores a method definition named fetch (minified SearchableMap.fetch)', () => {
  // Real shape from dist/main.js: `...return this}fetch(t,r){if(typeof t...`
  const src = `update(t,r){return this}fetch(t,r){if(typeof t!="string")throw new Error("x")}`
  const { ok } = scanBundle(src)
  assert.equal(ok, true)
})

test('still flags a real fetch( call even when preceded by }', () => {
  const { ok, violations } = scanBundle(`if(a){log();ping()}fetch("https://evil.example")`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'fetch('))
})

test('still flags fetch( used as a condition: if(fetch(x)){', () => {
  const { ok, violations } = scanBundle(`if(fetch("https://evil.example")){doThing()}`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'fetch('))
})

test('benign dexie error-message URL is not a violation', () => {
  // Trips no FORBIDDEN token even with an empty ALLOWLIST.
  const src = `throw new Error("see https://dexie.org/docs/Version/Version.stores()")`
  const { ok } = scanBundle(src)
  assert.equal(ok, true)
})

// --- Fix 1: requestUrl (Obsidian's HTTP client) ---------------------------

test('detects requestUrl({url}) call', () => {
  const { ok, violations } = scanBundle(`await requestUrl({ url: "https://evil.example" })`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'requestUrl'))
})

test('detects import { requestUrl } from "obsidian" on its own', () => {
  const { ok, violations } = scanBundle(`import { requestUrl } from 'obsidian'`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'requestUrl'))
})

// --- Fix 3: dynamic + side-effect import of node modules ------------------

test('detects dynamic import("node:http") and import("http")', () => {
  assert.equal(scanBundle(`const h = await import("node:http")`).ok, false)
  assert.equal(scanBundle(`const h = await import("http")`).ok, false)
})

test('detects side-effect import "node:net"', () => {
  const { ok, violations } = scanBundle(`import "node:net"`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'import:net'))
})

// --- Fix 6: pattern gaps ------------------------------------------------------

test('detects new (WebSocket)(...) and new(WebSocket)(...)', () => {
  assert.equal(scanBundle(`const w = new (WebSocket)("ws://x")`).ok, false)
  assert.equal(scanBundle(`const w = new(WebSocket)("ws://x")`).ok, false)
})

test('detects http2.createSecureServer', () => {
  const { ok, violations } = scanBundle(`const s = http2.createSecureServer(o)`)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'createServer'))
})

test('detects globalThis/window/self .fetch( but not this._tree.fetch(', () => {
  for (const s of [`globalThis.fetch(u)`, `window.fetch(u)`, `self.fetch(u)`]) {
    const { ok, violations } = scanBundle(s)
    assert.equal(ok, false, s)
    assert.ok(violations.some(v => v.token === 'global.fetch('), s)
  }
  assert.equal(scanBundle(`this._tree.fetch(node)`).ok, true)
})

test('minisearch method-definition fetch(t,r){ still passes (lookahead regression)', () => {
  const src = `...return this}fetch(t,r){if(typeof t!="string")throw new Error("x")}`
  assert.equal(scanBundle(src).ok, true)
})

// --- Fix 5: violation reporting shows context around the match --------------

test('long line: real fetch() buried in filler is flagged with context', () => {
  const filler = 'x'.repeat(2500)
  const line = `${filler};fetch("https://evil.example");${'y'.repeat(2500)}`
  const { ok, violations } = scanBundle(line)
  assert.equal(ok, false)
  const v = violations.find(x => x.token === 'fetch(')
  assert.ok(v)
  assert.ok(v.text.includes('https://evil.example'), `text was: ${v.text}`)
  assert.ok(v.text.length < 400, 'context window should be small, not the whole line')
  assert.equal(typeof v.offset, 'number')
  assert.ok(v.offset > 2000)
})

// --- Fix 2: empty allowlist cannot be used as a bypass ---------------------

test('empty allowlist: dexie.org on the same line as http.createServer still fails', () => {
  const src = `/* see https://dexie.org */ const s = http.createServer(x)`
  const { ok, violations } = scanBundle(src)
  assert.equal(ok, false)
  assert.ok(violations.some(v => v.token === 'createServer'))
})

test('source scanner rejects unsafe HTML and code execution sinks', () => {
  for (const src of [
    `{@html title}`,
    `new DOMParser()`,
    `node.innerHTML = value`,
    `icon.outerHTML`,
    `node.insertAdjacentHTML('beforeend', value)`,
    `eval(value)`,
    `new Function(value)`,
  ]) {
    assert.equal(scanSource(src).ok, false, src)
  }
})

test('source scanner rejects declarative remote resources and Icon Folder hooks', () => {
  for (const src of [
    `<iframe src="https://example.com"></iframe>`,
    `<img src="https://example.com/pixel.png">`,
    `background: url(https://example.com/pixel.png)`,
    `app.plugins.getPlugin('obsidian-icon-folder')`,
    `import { loadIconSVG } from './icon-utils'`,
  ]) {
    assert.equal(scanSource(src).ok, false, src)
  }
})

test('source scanner allows escaped text, native icons and user-clicked https links', () => {
  const src = `
    <span>{title}</span>
    setIcon(element, 'file')
    safeLink('Help', 'https://help.obsidian.md/test')
  `
  assert.equal(scanSource(src).ok, true)
})
