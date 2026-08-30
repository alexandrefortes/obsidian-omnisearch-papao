# Manutenção do fork

## Ambiente

- **Build oficial: Windows.** `corepack enable` → `pnpm install` → `pnpm build`.
- **WSL** (`~/projetos/obsidian-omnisearch-papao`) serve só para editar e usar git.
- `pnpm build` roda, em ordem: `tsc -noEmit` → esbuild → guardrail (`scripts/verificar-sem-rede.mjs`). Se o guardrail falhar, o build falha.

## Comandos

| Comando | O quê |
| --- | --- |
| `pnpm build` | tsc + esbuild + guardrail; gera `dist/` |
| `pnpm test` | Jest, incluindo regressões de API, HTML e settings |
| `pnpm test:scripts` | scanner do guardrail, 23 testes |
| `pnpm test:sync` | transferência de atalhos, 12 casos |
| `pnpm guardrail` | só o guardrail, sobre o `dist/main.js` atual |

## Manutenção independente

O fork não acompanha automaticamente versões futuras do Omnisearch. O commit
upstream registrado em `CHANGES-PAPAO.md` é somente a base histórica.

1. Atualizar dependências de produção ou desenvolvimento em grupos pequenos.
2. Rodar `pnpm audit`, `pnpm peers check` e todas as barreiras de validação.
3. Nunca aceitar uma atualização que reintroduza integração externa, HTML bruto,
   SVG arbitrário ou APIs de rede.
4. Subir apenas o sufixo `papao.<n>` enquanto a base funcional continuar 1.30.1.
5. Atualizar `CHANGES-PAPAO.md` e registrar o novo SHA-256 do bundle.
6. Sincronizar primeiro em um vault de teste e depois nos vaults de uso.

## Regra inegociável

Nunca reintroduzir: `httpApiEnabled`, `DANGER_httpHost`, `api-server.ts`,
`createServer`, `fetch` / XHR / WebSocket / `requestUrl`, `getTextExtractor`,
`getAIImageAnalyzer`, `getChsSegmenter`.

Arquivo apagado que reaparece num merge é apagado de novo.

**Nunca** usar `-X theirs`, `--force` ou `--no-verify` para forçar um merge.
Se o guardrail disparar, o merge está errado; conserte o fonte. **Nunca
desative o guardrail e nunca o marque como resolvido.** Na dúvida: pare e
revise à mão; o padrão seguro é remover.

## Release local

- `dist/` contém os três arquivos do plugin: `main.js`, `manifest.json`, `styles.css`.
- Registre o hash em `CHANGES-PAPAO.md`:
  `Get-FileHash dist/main.js -Algorithm SHA256`
- `versions.json` e `version-bump.mjs` são resíduos do upstream; este fork não os usa.

## Release pública

- A tag deve ser idêntica ao campo `version` de `manifest.json`.
- O push da tag aciona `.github/workflows/release.yml`.
- O workflow reinstala as dependências pelo lockfile, executa o build e o
  guardrail, confere a versão e publica `main.js`, `manifest.json` e
  `styles.css` como assets de uma GitHub pre-release instalável pelo BRAT.
- O workflow usa somente o `GITHUB_TOKEN` efêmero fornecido pelo GitHub e tem
  permissão restrita a `contents: write`.

## Instalar nos vaults

```
pnpm build
powershell -NoProfile -File scripts/sync-to-vaults.ps1 -Vaults 'C:\Path\To\Vault'
```

- Recusa rodar com o Obsidian aberto. Passe `-Force` para ignorar.
- Backups de atalhos vão para `%LOCALAPPDATA%\omnisearch-papao\hotkeys-backups\`.
- `data.json` só é semeado (a partir de `config/data.json.seed`) quando ainda não existe.
- Ativar/desativar o plugin em Community Plugins é passo manual na UI.
- **Android:** Ajustes → Sync → "Sync installed community plugins".
- Como alternativa, copie `config/vaults.example.psd1` para o arquivo local
  ignorado `config/vaults.local.psd1` e preencha seus próprios caminhos.
