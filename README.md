# Omnisearch Papão

Fork pessoal endurecido do [Omnisearch](https://github.com/scambier/obsidian-omnisearch)
de Simon Cambier. Busca local para o Obsidian, sem APIs diretas de rede,
recursos remotos automáticos ou integrações com outros plugins.

## O que foi removido e por quê

- **Servidor HTTP embutido** e suas configurações: abria uma porta local.
- **Integrações Text Extractor / AI Image Analyzer**: indexação de PDF, imagem (OCR) e Office via plugins de terceiros. Sem elas, arquivos não-texto entram no índice só pelo nome.
- **Segmentador CJK (`cm-chs-patch`)**: dependência de plugin externo. Sem ele, texto chinês não é quebrado em palavras e o recall de CJK cai.
- **Icon Folder**: o fork usa apenas ícones nativos do Obsidian; não lê nem injeta SVG de pacotes externos.
- **Widgets de doação** (GitHub Sponsors, Ko-fi): carregavam recursos remotos na tela de configurações. Só isso motivou a remoção; o gesto em si não faz requisição nenhuma.

A busca em arquivos `.md` e texto puro é **idêntica** à do upstream.

> **Caso queira pagar um café para o Simon, esse é o link.** O plugin original dele é sensacional.
>
> - [GitHub Sponsors](https://github.com/sponsors/scambier)
> - [Ko-fi](https://ko-fi.com/scambier)

## Segurança e privacidade

`pnpm build` termina rodando um guardrail (`scripts/verificar-sem-rede.mjs`)
que falha se APIs diretas de rede, recursos remotos automáticos, sinks de HTML
inseguro ou integrações removidas reaparecerem no bundle ou no fonte. É uma
barreira contra reintrodução acidental, não uma prova matemática contra código
deliberadamente ofuscado ou comprometimento do ambiente de build.

O índice e o histórico de busca ficam localmente no IndexedDB do Obsidian e não
são criptografados pelo plugin. Quem já tem acesso ao perfil local do Obsidian
pode acessar esses dados.

Versão mínima verificada do Obsidian: **1.8.7**.

## Instalação pelo BRAT

1. Instale e ative o plugin comunitário [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Execute **BRAT: Add a beta plugin for testing**.
3. Informe `alexandrefortes/obsidian-omnisearch-papao` e selecione a versão mais recente.
4. Ative **Omnisearch Papao** em **Community plugins**.

O BRAT baixa `main.js`, `manifest.json` e `styles.css` diretamente da release do
GitHub. A versão da tag, o nome da release e a versão do manifesto são iguais.

## Build e instalação local

```powershell
corepack pnpm install
corepack pnpm build
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/sync-to-vaults.ps1 `
  -Vaults 'C:\Path\To\Vault'
```

Também é possível copiar `config/vaults.example.psd1` para
`config/vaults.local.psd1`; o arquivo local é ignorado pelo Git. O sincronizador
nunca sobrescreve um `data.json` existente e recusa executar com o Obsidian
aberto, salvo uso explícito de `-Force`.

## Documentação

- [CHANGES-PAPAO.md](./CHANGES-PAPAO.md): registro de alterações (GPL-3.0 §5(a))
- [MANUTENCAO.md](./MANUTENCAO.md): como manter e atualizar o fork
- [LICENSE](./LICENSE)

## Licença

GPL-3.0, herdada do upstream [scambier/obsidian-omnisearch](https://github.com/scambier/obsidian-omnisearch).
Crédito a Simon Cambier. O código do fork é publicado sob os mesmos termos.
