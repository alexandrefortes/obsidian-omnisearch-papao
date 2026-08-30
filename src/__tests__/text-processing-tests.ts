import type OmnisearchPlugin from '../main'
import { TextProcessor } from '../tools/text-processing'

function makeProcessor(renderLineReturnInExcerpts = true): TextProcessor {
  const plugin = {
    settings: {
      highlight: true,
      ignoreDiacritics: false,
      ignoreArabicDiacritics: false,
      renderLineReturnInExcerpts,
    },
  } as unknown as OmnisearchPlugin
  return new TextProcessor(plugin)
}

describe('TextProcessor safe rendering', () => {
  it('returns plain-text segments and preserves potentially hostile text', () => {
    const processor = makeProcessor()
    const source = '<img src=x onerror=alert(1)> Alpha & beta'
    const segments = processor.highlightText(source, [
      { match: 'Alpha', offset: 35 },
    ])

    expect(segments.map(segment => segment.text).join('')).toBe(source)
    expect(segments).toContainEqual({ text: 'Alpha', highlighted: true })
    expect(segments.every(segment => typeof segment.text === 'string')).toBe(
      true
    )
  })

  it('highlights matches containing HTML metacharacters as plain text', () => {
    const processor = makeProcessor()
    expect(
      processor.highlightText('before <tag> after', [
        { match: '<tag>', offset: 7 },
      ])
    ).toEqual([
      { text: 'before ', highlighted: false },
      { text: '<tag>', highlighted: true },
      { text: ' after', highlighted: false },
    ])
  })

  it('keeps the legacy API excerpt escaped while UI text stays raw', () => {
    const processor = makeProcessor()
    const source = '<script>alert("x")</script>\nsecond line'

    expect(processor.makeExcerptText(source, -1)).toBe(source)
    expect(processor.makeExcerpt(source, -1)).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;<br>second line'
    )
  })

  it('does not emit br markup when line rendering is disabled', () => {
    const processor = makeProcessor(false)
    expect(processor.makeExcerpt('first\nsecond', -1)).toBe('first\nsecond')
  })
})
