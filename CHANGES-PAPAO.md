# Registro de alterações do fork (GPL-3.0 §5(a))

Este arquivo cumpre a GPL-3.0 §5(a): registra quais arquivos foram
modificados em relação ao upstream e quando.

- **Upstream:** `scambier/obsidian-omnisearch`, tag `1.30.1`, commit `7ca477d`
- **Fork:** `omnisearch-papao`, versão `1.30.1-papao.1`
- **Autor do fork:** Alexandre Fortes ("Papão")
- **Data:** 2026-08-30

O objetivo do fork é uma busca 100% local: nenhum servidor HTTP embutido,
nenhuma integração com plugin externo, nenhum recurso remoto carregado.
A busca em arquivos `.md` e texto puro é idêntica à do upstream.

## Removido

| O quê | Arquivos |
| --- | --- |
| Servidor HTTP embutido e suas configurações | apagados `src/tools/api-server.ts`, `src/settings/settings-http.ts`; limpos `src/main.ts`, `src/settings/index.ts`, `src/settings/utils.ts` |
| Integrações Text Extractor / AI Image Analyzer (4 toggles de indexação externa) | `src/main.ts`, `src/globals.ts`, `src/settings/settings-indexing.ts`, `src/notes-indexer.ts`, `src/repositories/documents-repository.ts`, `src/settings/utils.ts`, `src/settings/index.ts` |
| Gancho do segmentador CJK (`cm-chs-patch`) | `src/search/tokenizer.ts` |
| Widgets de doação (iframe do GitHub Sponsors, img do Ko-fi — ambos carregavam recursos remotos na tela de configurações) | `src/settings/index.ts`; `fundingUrl` removido de `manifest.json` e `manifest-beta.json` |
| Texto/comentários residuais citando as integrações removidas | `src/settings/settings-ui.ts`, `src/tools/notes.ts`, bloco comentado morto em `src/main.ts` |
| Automação de release do upstream | apagado `.github/workflows/release.yml` |

## Alterado

| O quê | Arquivos |
| --- | --- |
| Identidade: id `omnisearch-papao`, nome `Omnisearch Papão`, versão `1.30.1-papao.1` | `manifest.json`, `manifest-beta.json` |
| Nome do pacote `omnisearch-papao` + scripts `guardrail`, `test:scripts`, `test:sync`; guardrail encadeado ao final de `pnpm build` | `package.json` |
| Nome do IndexedDB: `omnisearch/cache/<appId>` → `omnisearch-papao/cache/<appId>` | `src/database.ts` |
| Chave do localStorage: `omnisearch-disabled` → `omnisearch-papao-disabled` | `src/globals.ts` |

### `minAppVersion` mantido em `1.7.2`

É o valor que o upstream de fato publica no manifesto da tag `1.30.1`. Um
fork que só remove código não pode exigir uma API mais nova do Obsidian.
O `versions.json` do upstream diz `1.13.3` para a 1.30.1, mas o próprio
manifesto do upstream discorda — não "corrigir" isso.

## Adicionado

- `scripts/lib/scan-bundle.mjs` + `scripts/__tests__/scan-bundle.test.mjs` — scanner sem-rede (função pura + 20 testes).
- `scripts/verificar-sem-rede.mjs` — CLI de guarda, último passo de `pnpm build`.
- `scripts/sync-to-vaults.ps1`, `scripts/lib/Move-OmnisearchHotkeys.ps1`, `scripts/test-sync-to-vaults.ps1` — instalação nos vaults + transferência de atalhos (+ 12 casos de teste).
- `config/data.json.seed` — 33 chaves, a baseline papão menos as 8 configurações removidas.
- `__mocks__/obsidian.js`, `__mocks__/svelte/store.js` e a devDependency `jest-environment-jsdom` — `pnpm test` estava quebrado no upstream na tag `1.30.1` (jest 30 deixou de embutir o jsdom; o pacote `obsidian` só traz tipos; `svelte/store` é só-ESM). Restauram a barreira de testes. São fixtures de teste / devDependencies e nunca entram no bundle publicado.

## Consequências visíveis ao usuário

- **Recall de CJK menor:** sem o segmentador, texto chinês não é mais quebrado em palavras. Instalar `cm-chs-patch` não ajuda mais.
- **Índice do zero no primeiro uso:** por causa do novo nome de banco, o fork não compartilha mais o IndexedDB do plugin oficial (o compartilhamento fazia os dois sobrescreverem o índice um do outro). O fork reconstrói o próprio índice na primeira execução.

## Guardrail — o que cobre

Varre o `dist/main.js` construído em busca de `createServer`/`createSecureServer`,
`http.request`, `https.request`, `XMLHttpRequest`, `new WebSocket`,
`new EventSource`, `sendBeacon`, `requestUrl`, `fetch(` puro,
`globalThis|window|self .fetch(`, e `require`/`from`/`import()`/import
por efeito colateral de `http, https, http2, net, tls, dgram, dns`; e faz
`git grep` em `src/` por `github.com/sponsors`, `ko-fi.com`,
`getTextExtractor`, `getAIImageAnalyzer`, `getChsSegmenter`, `api-server`,
`httpApiEnabled`, `DANGER_httpHost`, `requestUrl`.

Defende contra **reintrodução acidental** (um merge, um bump de dependência),
**não** contra ofuscação deliberada de quem já controla o código-fonte. Se
`git` não estiver disponível, o guardrail falha em vez de pular a varredura
do fonte silenciosamente.

## Hash de release

SHA-256 de `dist/main.js` (build de 2026-08-30, 703415 bytes):

```
FF8A797A8B8C10C2D9255DE0D20E37383BE2D940C3B661DB7CAF7BF16B9DC4F9
```
