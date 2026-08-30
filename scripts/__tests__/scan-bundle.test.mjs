import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanBundle } from '../lib/scan-bundle.mjs'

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

test('allowlisted benign string is not a violation', () => {
  const src = `throw new Error("see https://dexie.org/docs/Version/Version.stores()")`
  const { ok } = scanBundle(src)
  assert.equal(ok, true)
})
