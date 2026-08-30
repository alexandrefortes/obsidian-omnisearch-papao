jest.mock('../components/modals', () => ({
  OmnisearchVaultModal: jest.fn(),
}))

import type OmnisearchPlugin from '../main'
import { registerAPI, unregisterAPI, type OmnisearchApi } from '../tools/api'

type TestWindow = Window & {
  omnisearch?: OmnisearchApi
  omnisearchPapao?: OmnisearchApi
}

function makePlugin(): OmnisearchPlugin {
  return {
    app: {
      vault: {
        getName: jest.fn(() => 'test-vault'),
      },
    },
    notesIndexer: {
      refreshIndex: jest.fn(async () => undefined),
    },
    registerObsidianProtocolHandler: jest.fn(),
    searchEngine: {},
    settings: {
      ignoreArabicDiacritics: false,
      ignoreDiacritics: true,
    },
    textProcessor: {},
  } as unknown as OmnisearchPlugin
}

describe('registerAPI', () => {
  const apiWindow = activeWindow as TestWindow

  afterEach(() => {
    delete apiWindow.omnisearch
    delete apiWindow.omnisearchPapao
  })

  it('registers the API on the fork instance without the upstream plugin id', () => {
    const plugin = makePlugin()

    expect(() => registerAPI(plugin)).not.toThrow()
    expect(plugin.api).toBe(apiWindow.omnisearchPapao)
    expect(plugin.api).toBe(apiWindow.omnisearch)
    const registerHandler = jest.mocked(plugin.registerObsidianProtocolHandler)
    expect(registerHandler).toHaveBeenCalledWith(
      'omnisearch',
      expect.any(Function)
    )

    unregisterAPI(plugin)
  })

  it('does not overwrite or delete another plugin legacy API', () => {
    const otherApi = { search: jest.fn() } as unknown as OmnisearchApi
    apiWindow.omnisearch = otherApi
    const plugin = makePlugin()

    registerAPI(plugin)
    expect(apiWindow.omnisearch).toBe(otherApi)
    expect(apiWindow.omnisearchPapao).toBe(plugin.api)

    unregisterAPI(plugin)
    expect(apiWindow.omnisearch).toBe(otherApi)
    expect(apiWindow.omnisearchPapao).toBeUndefined()
  })

  it('can register again after unload', () => {
    const first = makePlugin()
    registerAPI(first)
    const firstApi = first.api
    unregisterAPI(first)

    const second = makePlugin()
    registerAPI(second)
    expect(second.api).toBeDefined()
    expect(second.api).not.toBe(firstApi)
    unregisterAPI(second)
  })
})
