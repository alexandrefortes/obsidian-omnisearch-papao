import type { ResultNote } from '../globals'
import { Query } from '../search/query'
import type OmnisearchPlugin from '../main'
import { OmnisearchVaultModal } from '../components/modals'

export type ResultNoteApi = {
  score: number
  vault: string
  path: string
  basename: string
  foundWords: string[]
  matches: SearchMatchApi[]
  excerpt: string
}

export type SearchMatchApi = {
  match: string
  offset: number
}

let notified = false

/**
 * Callbacks to be called when the search index is ready
 */
let onIndexedCallbacks: Array<() => void> = []

function mapResults(
  plugin: OmnisearchPlugin,
  results: ResultNote[]
): ResultNoteApi[] {
  return results.map(result => {
    const { score, path, basename, foundWords, matches, content } = result

    const excerpt = plugin.textProcessor.makeExcerpt(
      content,
      matches[0]?.offset ?? -1
    )

    const res: ResultNoteApi = {
      score,
      vault: plugin.app.vault.getName(),
      path,
      basename,
      foundWords,
      matches: matches.map(match => {
        return {
          match: match.match,
          offset: match.offset,
        }
      }),
      excerpt: excerpt,
    }

    return res
  })
}

export function notifyOnIndexed(): void {
  notified = true
  onIndexedCallbacks.forEach(cb => cb())
}

export type OmnisearchApi = ReturnType<typeof getApi>

type ApiWindow = Window & {
  omnisearch?: OmnisearchApi
  omnisearchPapao?: OmnisearchApi
}

let registeredApi: OmnisearchApi | undefined
let ownsLegacyGlobal = false

export function registerAPI(plugin: OmnisearchPlugin): void {
  // Url scheme for obsidian://omnisearch?query=foobar
  plugin.registerObsidianProtocolHandler('omnisearch', params => {
    new OmnisearchVaultModal(plugin, params.query).open()
  })

  const api = getApi(plugin)

  const apiWindow = activeWindow as ApiWindow
  apiWindow.omnisearchPapao = api
  ownsLegacyGlobal = apiWindow.omnisearch === undefined
  if (ownsLegacyGlobal) apiWindow.omnisearch = api
  registeredApi = api
  // Deprecated API access through app.plugins.plugins[pluginId]. The registry
  // entry is the plugin instance itself, so attach the API directly instead of
  // looking up the upstream "omnisearch" id, which does not exist in this fork.
  plugin.api = api
}

export function unregisterAPI(plugin: OmnisearchPlugin): void {
  const apiWindow = activeWindow as ApiWindow
  if (apiWindow.omnisearchPapao === plugin.api) {
    delete apiWindow.omnisearchPapao
  }
  if (ownsLegacyGlobal && apiWindow.omnisearch === plugin.api) {
    delete apiWindow.omnisearch
  }
  if (registeredApi === plugin.api) registeredApi = undefined
  plugin.api = undefined
  ownsLegacyGlobal = false
  notified = false
  onIndexedCallbacks = []
}

export function getApi(plugin: OmnisearchPlugin) {
  return {
    async search(q: string): Promise<ResultNoteApi[]> {
      const query = new Query(q, {
        ignoreDiacritics: plugin.settings.ignoreDiacritics,
        ignoreArabicDiacritics: plugin.settings.ignoreArabicDiacritics,
      })
      const raw = await plugin.searchEngine.getSuggestions(query)
      return mapResults(plugin, raw)
    },
    registerOnIndexed(cb: () => void): void {
      onIndexedCallbacks.push(cb)
      // Immediately call the callback if the indexing is already ready done
      if (notified) {
        cb()
      }
    },
    unregisterOnIndexed(cb: () => void): void {
      onIndexedCallbacks = onIndexedCallbacks.filter(o => o !== cb)
    },
    refreshIndex: (): Promise<void> => plugin.notesIndexer.refreshIndex(),
  }
}
