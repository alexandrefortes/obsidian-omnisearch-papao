/*
 * Manual mock for `svelte/store`, used automatically by Jest.
 *
 * Svelte 5 ships `svelte/store` as ESM-only (`import` statements), and Jest does
 * not transform files inside `node_modules`, so requiring it from `src/globals.ts`
 * throws "Cannot use import statement outside a module". The test suites never
 * exercise Svelte stores - `globals.ts` just creates one at module load - so a
 * tiny CommonJS re-implementation of the store contract is enough.
 */

function noop() {}

function safeNotEqual(a, b) {
  return a != a ? b == b : a !== b || (a && typeof a === 'object') || typeof a === 'function'
}

function writable(value, start = noop) {
  const subscribers = new Set()
  let stop = null

  function set(newValue) {
    if (safeNotEqual(value, newValue)) {
      value = newValue
      if (stop) {
        for (const [run] of subscribers) run(value)
      }
    }
  }

  function update(fn) {
    set(fn(value))
  }

  function subscribe(run, invalidate = noop) {
    const subscriber = [run, invalidate]
    subscribers.add(subscriber)
    if (subscribers.size === 1) {
      stop = start(set, update) || noop
    }
    run(value)
    return () => {
      subscribers.delete(subscriber)
      if (subscribers.size === 0 && stop) {
        stop()
        stop = null
      }
    }
  }

  return { set, update, subscribe }
}

function readable(value, start) {
  return { subscribe: writable(value, start).subscribe }
}

function get(store) {
  let result
  const unsub = store.subscribe(v => {
    result = v
  })
  unsub()
  return result
}

function derived(stores, fn, initialValue) {
  const single = !Array.isArray(stores)
  const storesArray = single ? [stores] : stores
  return readable(initialValue, set => {
    const values = []
    let started = false
    const sync = () => {
      if (!started) return
      const result = single ? fn(values[0]) : fn(values)
      set(result)
    }
    const unsubscribers = storesArray.map((s, i) =>
      s.subscribe(v => {
        values[i] = v
        sync()
      })
    )
    started = true
    sync()
    return () => unsubscribers.forEach(u => u())
  })
}

module.exports = { writable, readable, derived, get }
