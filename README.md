# Omnisearch Papão

Fork pessoal endurecido do [Omnisearch](https://github.com/scambier/obsidian-omnisearch)
de Simon Cambier. Busca 100% local para o Obsidian, sem superfície de rede.

## O que foi removido e por quê

- **Servidor HTTP embutido** e suas configurações — abria uma porta local.
- **Integrações Text Extractor / AI Image Analyzer** — indexação de PDF, imagem (OCR) e Office via plugins de terceiros. Sem elas, arquivos não-texto entram no índice só pelo nome.
- **Segmentador CJK (`cm-chs-patch`)** — dependência de plugin externo. Sem ele, texto chinês não é quebrado em palavras e o recall de CJK cai.
- **Widgets de doação** (GitHub Sponsors, Ko-fi) — carregavam recursos remotos na tela de configurações. Foi o único motivo da remoção: os widgets faziam requisição, não o gesto.

A busca em arquivos `.md` e texto puro é **idêntica** à do upstream.

> **Caso queira pagar um café para o Simon, esse é o link.** O plugin original dele é sensacional.
>
> - [GitHub Sponsors](https://github.com/sponsors/scambier)
> - [Ko-fi](https://ko-fi.com/scambier)

## Garantia

`pnpm build` termina rodando um guardrail (`scripts/verificar-sem-rede.mjs`)
que falha o build se qualquer superfície de rede (servidor, `fetch`, XHR,
WebSocket, `requestUrl`, módulos `http`/`net`/...) ou as integrações
removidas reaparecerem no bundle ou no fonte. Ele protege contra
reintrodução acidental, não contra ofuscação deliberada.

## Documentação

- [CHANGES-PAPAO.md](./CHANGES-PAPAO.md) — registro de alterações (GPL-3.0 §5(a))
- [MANUTENCAO.md](./MANUTENCAO.md) — como manter e atualizar o fork
- [LICENSE](./LICENSE)

## Licença

GPL-3.0, herdada do upstream [scambier/obsidian-omnisearch](https://github.com/scambier/obsidian-omnisearch).
Crédito a Simon Cambier. O código do fork é publicado sob os mesmos termos.
