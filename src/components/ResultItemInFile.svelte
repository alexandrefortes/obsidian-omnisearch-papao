<script lang="ts">
  import type { ResultNote } from '../globals'
  import ResultItemContainer from './ResultItemContainer.svelte'
  import type OmnisearchPlugin from '../main'

  export let plugin: OmnisearchPlugin
  export let offset: number
  export let note: ResultNote
  export let index = 0
  export let selected = false

  $: cleanedContent = plugin.textProcessor.makeExcerptText(
    note?.content ?? '',
    offset
  )
  $: highlightedContent = plugin.textProcessor.highlightText(
    cleanedContent,
    note.matches
  )
</script>

<ResultItemContainer
  id="{index.toString()}"
  on:auxclick
  on:click
  on:mousemove
  selected="{selected}">
  <div
    class="omnisearch-result__body"
    class:omnisearch-result__body--preserve-lines={plugin.settings
      .renderLineReturnInExcerpts}>
    {#each highlightedContent as segment}
      {#if segment.highlighted}
        <span
          class="suggestion-highlight omnisearch-highlight"
          class:omnisearch-default-highlight={plugin.settings.highlight}
          >{segment.text}</span>
      {:else}{segment.text}{/if}
    {/each}
  </div>
</ResultItemContainer>
