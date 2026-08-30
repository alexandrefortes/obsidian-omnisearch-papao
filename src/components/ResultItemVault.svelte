<script lang="ts">
  import { showExcerpt } from '../settings/index'
  import type { ResultNote } from '../globals'
  import {
    getExtension,
    isFileCanvas,
    isFileBase,
    isFileExcalidraw,
    isFileImage,
    isFilePDF,
    pathWithoutFilename,
  } from '../tools/utils'
  import ResultItemContainer from './ResultItemContainer.svelte'
  import type OmnisearchPlugin from '../main'
  import { setIcon, TFile } from 'obsidian'
  import type { SearchMatch } from '../globals'

  export let selected = false
  export let note: ResultNote
  export let plugin: OmnisearchPlugin

  let imagePath: string | null = null
  let title = ''
  let notePath = ''
  // Lazy-computed body matches for offscreen results
  // Pre-computed for first 10 visible results, deferred for the rest
  let lazyMatches: SearchMatch[] = []

  let elFolderPathIcon: HTMLElement | null = null
  let elFilePathIcon: HTMLElement | null = null
  let elEmbedIcon: HTMLElement | null = null

  $: {
    imagePath = null
    if (isFileImage(note.path)) {
      const file = plugin.app.vault.getAbstractFileByPath(note.path)
      if (file instanceof TFile) {
        imagePath = plugin.app.vault.getResourcePath(file)
      }
    }
  }

  $: matchesTitle = plugin.textProcessor.getMatches(title, note.foundWords)
  $: matchesNotePath = plugin.textProcessor.getMatches(
    notePath,
    note.foundWords
  )

  // Compute body matches lazily for offscreen results
  $: {
    if (note.matches.length > 0) {
      lazyMatches = note.matches
    } else if (note.foundWords.length > 0 && note.content) {
      // Defer heavy regex to avoid blocking first paint
      setTimeout(() => {
        lazyMatches = plugin.textProcessor.getMatches(
          note.content,
          note.foundWords
        )
      }, 0)
    }
  }

  $: excerptText = plugin.textProcessor.makeExcerptText(
    note.content,
    lazyMatches[0]?.offset ?? -1
  )
  $: highlightedTitle = plugin.textProcessor.highlightText(title, matchesTitle)
  $: highlightedNotePath = plugin.textProcessor.highlightText(
    notePath,
    matchesNotePath
  )
  $: highlightedExcerpt = plugin.textProcessor.highlightText(
    excerptText,
    lazyMatches
  )
  $: glyph = false //cacheManager.getLiveDocument(note.path)?.doesNotExist
  $: {
    title = note.displayTitle || note.basename
    notePath = pathWithoutFilename(note.path)

    // Icons
    if (elFolderPathIcon) {
      setIcon(elFolderPathIcon, 'folder-open')
    }
    if (elFilePathIcon) {
      if (isFileImage(note.path)) {
        setIcon(elFilePathIcon, 'image')
      } else if (isFilePDF(note.path)) {
        setIcon(elFilePathIcon, 'file-text')
      } else if (
        isFileCanvas(note.path) ||
        isFileExcalidraw(note.path) ||
        isFileBase(note.path)
      ) {
        setIcon(elFilePathIcon, 'layout-dashboard')
      } else {
        setIcon(elFilePathIcon, 'file')
      }
    }
    if (elEmbedIcon) {
      setIcon(elEmbedIcon, 'corner-down-right')
    }
  }
</script>

<ResultItemContainer
  {glyph}
  id={note.path}
  cssClass=" {note.isEmbed ? 'omnisearch-result__embed' : ''}"
  on:auxclick
  on:click
  on:mousemove
  {selected}>
  <div>
    <div class="omnisearch-result__title-container">
      <span class="omnisearch-result__title">
        {#if note.isEmbed}
          <span
            bind:this={elEmbedIcon}
            title="The document above is embedded in this note"></span>
        {:else}
          <!-- File Icon -->
          <span class="omnisearch-result__icon" bind:this={elFilePathIcon}></span>
        {/if}
        <span>
          {#each highlightedTitle as segment}
            {#if segment.highlighted}
              <span
                class="suggestion-highlight omnisearch-highlight"
                class:omnisearch-default-highlight={plugin.settings.highlight}
                >{segment.text}</span>
            {:else}{segment.text}{/if}
          {/each}
        </span>
        {#if !note.displayTitle}
          <span class="omnisearch-result__extension">
            .{getExtension(note.path)}
          </span>
        {/if}

        <!-- Counter -->
        {#if lazyMatches.length > 0}
          <span class="omnisearch-result__counter">
            {lazyMatches.length}&nbsp;{lazyMatches.length > 1
              ? 'matches'
              : 'match'}
          </span>
        {/if}
      </span>
    </div>

    <!-- Folder path -->
    {#if notePath}
      <div class="omnisearch-result__folder-path">
        <!-- Folder Icon -->
        <span class="omnisearch-result__icon" bind:this={elFolderPathIcon}></span>
        <span>
          {#each highlightedNotePath as segment}
            {#if segment.highlighted}
              <span
                class="suggestion-highlight omnisearch-highlight"
                class:omnisearch-default-highlight={plugin.settings.highlight}
                >{segment.text}</span>
            {:else}{segment.text}{/if}
          {/each}
        </span>
      </div>
    {/if}

    <!-- Do not display the excerpt for embedding references -->
    {#if !note.isEmbed}
      <div style="display: flex; flex-direction: row;">
        {#if $showExcerpt}
          <div
            class="omnisearch-result__body"
            class:omnisearch-result__body--preserve-lines={plugin.settings
              .renderLineReturnInExcerpts}>
            {#each highlightedExcerpt as segment}
              {#if segment.highlighted}
                <span
                  class="suggestion-highlight omnisearch-highlight"
                  class:omnisearch-default-highlight={plugin.settings.highlight}
                  >{segment.text}</span>
              {:else}{segment.text}{/if}
            {/each}
          </div>
        {/if}

        <!-- Image -->
        {#if imagePath}
          <div class="omnisearch-result__image-container">
            <img style="width: 100px" src={imagePath} alt="" />
          </div>
        {/if}
      </div>
    {/if}
  </div>
</ResultItemContainer>
