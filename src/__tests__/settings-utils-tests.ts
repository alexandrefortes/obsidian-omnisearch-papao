jest.mock('../settings', () => ({ settings: {} }))

import {
  accent,
  br,
  description,
  safeLink,
  strong,
} from '../settings/utils'

describe('safe settings descriptions', () => {
  it('renders untrusted-looking strings as text, never as markup', () => {
    const fragment = description(
      '<img src=x onerror=alert(1)>',
      br(),
      accent('warning ', strong('<script>'))
    )
    const host = document.createElement('div')
    host.appendChild(fragment)

    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('script')).toBeNull()
    expect(host.textContent).toContain('<img src=x onerror=alert(1)>')
    expect(host.textContent).toContain('<script>')
  })

  it('keeps https links active and rejects executable protocols', () => {
    const fragment = description(
      safeLink('help', 'https://help.obsidian.md/test'),
      safeLink('bad', 'javascript:alert(1)')
    )
    const host = document.createElement('div')
    host.appendChild(fragment)
    const links = host.querySelectorAll('a')

    expect(links[0].getAttribute('href')).toBe('https://help.obsidian.md/test')
    expect(links[1].hasAttribute('href')).toBe(false)
  })
})
