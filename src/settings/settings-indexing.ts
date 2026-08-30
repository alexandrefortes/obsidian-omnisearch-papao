import { Setting, debounce } from 'obsidian'
import type OmnisearchPlugin from '../main'
import type { OmnisearchSettings } from './utils'
import { accent, br, code, description, saveSettings, strong } from './utils'

export function injectSettingsIndexing(
  plugin: OmnisearchPlugin,
  settings: OmnisearchSettings,
  containerEl: HTMLElement
) {
  const database = plugin.database

  const clearCacheDebounced = debounce(async () => {
    await database.clearCache()
  }, 1000)

  new Setting(containerEl)
    .setName('Indexing')
    .setHeading()
    .setDesc(
      description(
        accent(
          '⚠️ Changing indexing settings will clear the cache, and requires a restart of Obsidian.'
        )
      )
    )

  // Index filenames of unsupported files
  new Setting(containerEl)
    .setName('Index paths of unsupported files')
    .setDesc(
      description(
        'Omnisearch can index file',
        strong('names'),
        ' of "unsupported" files, such as ',
        code('.mp4'),
        ' or non-extracted PDFs and images.',
        br(),
        '"Obsidian setting" will respect the value of "Files & Links > Detect all file extensions".'
      )
    )
    .addDropdown(dropdown => {
      dropdown
        .addOptions({ yes: 'Yes', no: 'No', default: 'Obsidian setting' })
        .setValue(settings.unsupportedFilesIndexing)
        .onChange(async v => {
          clearCacheDebounced()
          if (v === 'yes' || v === 'no' || v === 'default') {
            settings.unsupportedFilesIndexing = v
          }
          await saveSettings(plugin)
        })
    })

  // Custom display title
  new Setting(containerEl)
    .setName('Set frontmatter property key as title')
    .setDesc(
      description(
        "If you have a custom property in your notes that you want to use as the title in search results. If you set this to '#heading', then use the first heading from a file as the title.",
        br(),
        'Leave empty to disable.'
      )
    )
    .addText(component => {
      component.setValue(settings.displayTitle).onChange(async v => {
        clearCacheDebounced()
        settings.displayTitle = v
        await saveSettings(plugin)
      })
    })

  // Additional text files to index
  new Setting(containerEl)
    .setName('Additional TEXT files to index')
    .setDesc(
      description(
        'In addition to standard ',
        code('md'),
        ' files, Omnisearch can also index other ',
        accent(strong('PLAINTEXT')),
        ' files.',
        br(),
        'Add extensions separated by a space, without the dot. Example: "',
        code('txt org csv'),
        '".',
        br(),
        '⚠️ ',
        accent(
          'Using extensions of non-plaintext files (like .pptx) WILL cause crashes, because Omnisearch will try to index their content.'
        )
      )
    )
    .addText(component => {
      component
        .setValue(settings.indexedFileTypes.join(' '))
        .setPlaceholder('Example: txt org csv')
        .onChange(async v => {
          await database.clearCache()
          settings.indexedFileTypes = v.split(' ')
          await saveSettings(plugin)
        })
    })

  // Index files without extension
  new Setting(containerEl)
    .setName('Index files without extension')
    .setDesc(
      description(
        'Enable this to also index files that have ',
        accent(strong('no file extension')),
        '.',
        br(),
        'These files will be indexed as plaintext files.'
      )
    )
    .addToggle(toggle => {
      toggle.setValue(settings.indexFilesWithoutExtension).onChange(async v => {
        await database.clearCache()
        settings.indexFilesWithoutExtension = v
        await saveSettings(plugin)
      })
    })
}
