import { App, Platform, Plugin } from 'obsidian'
import { settings } from '.'
import { K_DISABLE_OMNISEARCH, RecencyCutoff } from '../globals'

export type DescriptionNode =
  | string
  | {
      tag: 'a' | 'br' | 'code' | 'div' | 'span' | 'strong'
      children?: DescriptionNode[]
      className?: string
      href?: string
    }

export function description(...nodes: DescriptionNode[]): DocumentFragment {
  const desc = new DocumentFragment()
  const root = desc.appendChild(document.createElement('span'))

  const append = (parent: Node, node: DescriptionNode): void => {
    if (typeof node === 'string') {
      parent.appendChild(document.createTextNode(node))
      return
    }

    const element = document.createElement(node.tag)
    if (node.className) element.className = node.className
    if (node.tag === 'a' && node.href) {
      try {
        const url = new URL(node.href)
        if (url.protocol === 'https:') element.setAttribute('href', url.href)
      } catch {
        // Invalid links remain inert text containers.
      }
    }
    for (const child of node.children ?? []) append(element, child)
    parent.appendChild(element)
  }

  for (const node of nodes) append(root, node)
  return desc
}

export const br = (): DescriptionNode => ({ tag: 'br' })
export const code = (text: string): DescriptionNode => ({
  tag: 'code',
  children: [text],
})
export const strong = (text: string): DescriptionNode => ({
  tag: 'strong',
  children: [text],
})
export const accent = (...children: DescriptionNode[]): DescriptionNode => ({
  tag: 'span',
  className: 'omnisearch-setting-accent',
  children,
})
export const restartNotice = (): DescriptionNode =>
  accent(strong('Needs a restart to fully take effect.'))
export const safeLink = (text: string, href: string): DescriptionNode => ({
  tag: 'a',
  href,
  children: [text],
})

export interface WeightingSettings {
  weightBasename: number
  weightFilenameRegex: number
  weightDirectory: number
  weightH1: number
  weightH2: number
  weightH3: number
  weightUnmarkedTags: number
}
export function isPluginDisabled(app: App): boolean {
  return app.loadLocalStorage(K_DISABLE_OMNISEARCH) === '1'
}

export async function saveSettings(plugin: Plugin): Promise<void> {
  await plugin.saveData(settings)
}

export function isCacheEnabled(): boolean {
  return !Platform.isIosApp && settings.useCache
}
export interface OmnisearchSettings extends WeightingSettings {
  filenameRegex: string
  weightCustomProperties: { name: string; weight: number }[]
  /** Enables caching to speed up indexing */
  useCache: boolean
  /** Respect the "excluded files" Obsidian setting by downranking results ignored files */
  hideExcluded: boolean
  /** Boost more recent files */
  recencyBoost: RecencyCutoff
  /** downrank files in the given folders */
  downrankedFoldersFilters: string[]
  /** Ignore diacritics when indexing files */
  ignoreDiacritics: boolean
  ignoreArabicDiacritics: boolean

  /** Extensions of plain text files to index, in addition to .md */
  indexedFileTypes: string[]
  /** Index files without extension */
  indexFilesWithoutExtension: boolean
  /** Custom title field */
  displayTitle: string

  /** Enable indexing of unknown files */
  unsupportedFilesIndexing: 'yes' | 'no' | 'default'
  /** Activate the small 🔍 button on Obsidian's ribbon */
  ribbonIcon: boolean
  /** Display the small contextual excerpt in search results */
  showExcerpt: boolean
  /** Number of embeds references to display in search results */
  maxEmbeds: number
  /** Render line returns with <br> in excerpts */
  renderLineReturnInExcerpts: boolean
  /** Enable a "create note" button in the Vault Search modal */
  showCreateButton: boolean
  /** Re-execute the last query when opening Omnisearch */
  showPreviousQueryResults: boolean
  /** Key for the welcome message when Obsidian is updated. A message is only shown once. */
  welcomeMessage: string
  /** If a query returns 0 result, try again with more relax conditions */
  simpleSearch: boolean
  tokenizeUrls: boolean
  highlight: boolean
  splitCamelCase: boolean
  openInNewPane: boolean
  verboseLogging: boolean
  vimLikeNavigationShortcut: boolean
  fuzziness: '0' | '1' | '2'

  DANGER_forceSaveCache: boolean
}
