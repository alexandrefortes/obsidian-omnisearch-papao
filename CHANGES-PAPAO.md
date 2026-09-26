# Registro de alterações do fork (GPL-3.0 §5(a))

Este arquivo cumpre a GPL-3.0 §5(a): registra quais arquivos foram
modificados em relação ao upstream e quando.

- **Upstream:** `scambier/obsidian-omnisearch`, tag `1.30.1`, commit `7ca477d`
- **Fork:** `omnisearch-papao`, versão `1.30.1-papao.3`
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
| Widgets de doação (iframe do GitHub Sponsors, img do Ko-fi; ambos carregavam recursos remotos na tela de configurações) | `src/settings/index.ts`; `fundingUrl` removido de `manifest.json` e `manifest-beta.json` |
| Texto/comentários residuais citando as integrações removidas | `src/settings/settings-ui.ts`, `src/tools/notes.ts`, bloco comentado morto em `src/main.ts` |
| Integração Icon Folder e injeção de SVG arbitrário | apagado `src/tools/icon-utils.ts`; simplificado `src/components/ResultItemVault.svelte` para `setIcon()` nativo |
| Automação de release do upstream | substituída por workflow local mínimo, acionado somente por tag, que recompila, executa o guardrail e publica os três assets esperados pelo Obsidian/BRAT |

## Alterado

| O quê | Arquivos |
| --- | --- |
| Identidade: id `omnisearch-papao`, nome `Omnisearch Papão`, versão `1.30.1-papao.1` | `manifest.json`, `manifest-beta.json` |
| Nome do pacote `omnisearch-papao` + scripts `guardrail`, `test:scripts`, `test:sync`; guardrail encadeado ao final de `pnpm build` | `package.json` |
| Nome do IndexedDB: `omnisearch/cache/<appId>` → `omnisearch-papao/cache/<appId>` | `src/database.ts` |
| Chave do localStorage: `omnisearch-disabled` → `omnisearch-papao-disabled` | `src/globals.ts` |

### `minAppVersion` corrigido para `1.8.7`

O fork usa `App.loadLocalStorage` e `App.saveLocalStorage`, disponíveis a partir
do Obsidian 1.8.7. O manifesto anterior declarava 1.7.2 e prometia
compatibilidade que o código não podia garantir.

## Adicionado

- `scripts/lib/scan-bundle.mjs` + `scripts/__tests__/scan-bundle.test.mjs`: scanner sem-rede (função pura + 20 testes).
- `scripts/verificar-sem-rede.mjs`: CLI de guarda, último passo de `pnpm build`.
- `scripts/sync-to-vaults.ps1`, `scripts/lib/Move-OmnisearchHotkeys.ps1`, `scripts/test-sync-to-vaults.ps1`: instalação nos vaults + transferência de atalhos (+ 12 casos de teste).
- `config/data.json.seed`: 33 chaves, a baseline papão menos as 8 configurações removidas.
- `__mocks__/obsidian.js`, `__mocks__/svelte/store.js` e a devDependency `jest-environment-jsdom`. `pnpm test` estava quebrado no upstream na tag `1.30.1` (jest 30 deixou de embutir o jsdom; o pacote `obsidian` só traz tipos; `svelte/store` é só-ESM). Restauram a barreira de testes. São fixtures de teste / devDependencies e nunca entram no bundle publicado.

## Consequências visíveis ao usuário

- **Recall de CJK menor:** sem o segmentador, texto chinês não é mais quebrado em palavras. Instalar `cm-chs-patch` não ajuda mais.
- **Índice do zero no primeiro uso:** por causa do novo nome de banco, o fork não compartilha mais o IndexedDB do plugin oficial (o compartilhamento fazia os dois sobrescreverem o índice um do outro). O fork reconstrói o próprio índice na primeira execução.

## Correções do fork

### `1.30.1-papao.4` — 2026-09-26

- Adicionada regra configurável de peso por regex do nome do arquivo na seção
  **Results weighting**. A regex ignora diretório/extensão e não diferencia
  maiúsculas de minúsculas; peso `1` mantém o score original.
- Configurações antigas recebem padrão vazio/peso `1`, sem sobrescrever dados
  existentes do vault.
- Padrões inválidos são mostrados na interface e ignorados na busca. Limite de
  128 caracteres e rejeição conservadora de repetição aninhada/excessiva evitam
  padrões comuns de backtracking caro.
- Arquivos alterados: `package.json`, `manifest.json`, `manifest-beta.json`,
  `versions.json`, `src/settings/index.ts`, `src/settings/settings-weighting.ts`,
  `src/settings/utils.ts`, `src/search/search-engine.ts` e novo
  `src/search/filename-regex.ts`; testes em
  `src/__tests__/filename-regex-tests.ts`.

### `1.30.1-papao.3` — 2026-08-30

- Eliminada a renderização de conteúdo do vault com `{@html}`. Títulos,
  caminhos e excerpts agora são segmentos de texto escapados pelo Svelte.
- Removidos `DOMParser`, HTML genérico nas descrições de settings e SVG bruto.
- Removida a integração não documentada com Icon Folder; permanecem os ícones
  nativos do Obsidian.
- O fork não apaga mais arquivos de cache pertencentes ao plugin oficial.
- API tipada e protegida contra colisão: não sobrescreve nem remove a API global
  de outra instalação e pode ser registrada novamente após unload.
- Guardrail passa a varrer todos os arquivos no filesystem, inclusive não
  rastreados, e também bloqueia sinks de HTML, recursos remotos e execução
  dinâmica de código.
- Corrigidos o warning Svelte e o piso de compatibilidade do Obsidian.
- Dependências auditadas sem advisories conhecidos; ferramentas de build e
  teste alinhadas e `esbuild` atualizado.
- Scripts públicos não contêm caminhos pessoais e o teste de hotkeys usa uma
  fixture sanitizada.

### `1.30.1-papao.2` — 2026-08-30

- Corrigido o registro da API legada para anexá-la à instância
  `omnisearch-papao`, em vez de procurar o ID `omnisearch` do plugin oficial.
  Sem o plugin oficial instalado, essa referência antiga impedia a ativação com
  `TypeError: Cannot set properties of undefined (setting 'api')`.
- Adicionado teste de regressão para a ativação sem o ID do upstream presente.

## O que o guardrail cobre

Varre o `dist/main.js` construído em busca de `createServer`/`createSecureServer`,
`http.request`, `https.request`, `XMLHttpRequest`, `new WebSocket`,
`new EventSource`, `sendBeacon`, `requestUrl`, `fetch(` puro,
`globalThis|window|self .fetch(`, e `require`/`from`/`import()`/import
por efeito colateral de `http, https, http2, net, tls, dgram, dns`; e percorre
diretamente `src/` e `assets/` por `github.com/sponsors`, `ko-fi.com`,
`getTextExtractor`, `getAIImageAnalyzer`, `getChsSegmenter`, `api-server`,
`httpApiEnabled`, `DANGER_httpHost`, `requestUrl`.

Também bloqueia `{@html}`, `DOMParser`, `innerHTML`, `outerHTML`,
`insertAdjacentHTML`, `eval`, `new Function`, iframes, recursos HTTP declarativos
e o hook do Icon Folder.

Defende contra **reintrodução acidental** (uma edição ou bump de dependência),
**não** contra ofuscação deliberada de quem já controla o código-fonte. Se
o filesystem não puder ser lido, o guardrail falha em vez de pular a varredura.

## Hashes de release

### `1.30.1-papao.3`

SHA-256 de `dist/main.js` (build de 2026-08-30, 700935 bytes):

```
F83C0705B2FB039B2E8A8BA1ED2C31F58CE84044FA171109A9EC9106D12A1CC2
```

### `1.30.1-papao.2`

SHA-256 de `dist/main.js` (build de 2026-08-30, 703384 bytes):

```
EFD6879F52D0000BD6C4D69A39125DC3937C113D305AE865946374761A9EBFF3
```

### `1.30.1-papao.1`

SHA-256 de `dist/main.js` (build de 2026-08-30, 703415 bytes):

```
FF8A797A8B8C10C2D9255DE0D20E37383BE2D940C3B661DB7CAF7BF16B9DC4F9
```
