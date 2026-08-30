# Manutenção do fork

## Ambiente

- **Build oficial: Windows.** `corepack enable` → `pnpm install` → `pnpm build`.
- **WSL** (`~/projetos/obsidian-omnisearch-papao`) serve só para editar e usar git.
- `pnpm build` roda, em ordem: `tsc -noEmit` → esbuild → guardrail (`scripts/verificar-sem-rede.mjs`). Se o guardrail falhar, o build falha.

## Comandos

| Comando | O quê |
| --- | --- |
| `pnpm build` | tsc + esbuild + guardrail; gera `dist/` |
| `pnpm test` | Jest — 16 testes |
| `pnpm test:scripts` | scanner do guardrail — 20 testes |
| `pnpm test:sync` | transferência de atalhos — 12 casos |
| `pnpm guardrail` | só o guardrail, sobre o `dist/main.js` atual |

## Atualizar a partir do upstream

1. `git fetch upstream`
2. Revisar `git log --oneline master..upstream/master`.
3. `git checkout master && git merge --ff-only upstream/master`
4. `git checkout papao && git merge master`
5. Resolver **todo** conflito pelo lado sem-rede (ver regra abaixo).
6. `pnpm install && pnpm build` — o guardrail tem que passar. Rodar as três suítes de teste.
7. Subir a versão em `manifest.json` e `manifest-beta.json` (`1.30.1-papao.1` → `1.30.2-papao.1` etc.).
8. Atualizar `CHANGES-PAPAO.md` (arquivos tocados, data, novo `<hash>`).
9. `powershell -NoProfile -File scripts/sync-to-vaults.ps1` e testar no Obsidian.
10. Commit.

## Regra inegociável

Nunca reintroduzir: `httpApiEnabled`, `DANGER_httpHost`, `api-server.ts`,
`createServer`, `fetch` / XHR / WebSocket / `requestUrl`, `getTextExtractor`,
`getAIImageAnalyzer`, `getChsSegmenter`.

Arquivo apagado que reaparece num merge é apagado de novo.

**Nunca** usar `-X theirs`, `--force` ou `--no-verify` para forçar um merge.
Se o guardrail disparar, o merge está errado — conserte o fonte. **Nunca
desative o guardrail e nunca o marque como resolvido.** Na dúvida: pare e
revise à mão; o padrão seguro é remover.

## Release local

- `dist/` contém os três arquivos do plugin: `main.js`, `manifest.json`, `styles.css`.
- Registre o hash em `CHANGES-PAPAO.md`:
  `Get-FileHash dist/main.js -Algorithm SHA256`
- `versions.json` e `version-bump.mjs` são resíduos do upstream — este fork não os usa.

## Instalar nos vaults

```
pnpm build
powershell -NoProfile -File scripts/sync-to-vaults.ps1
```

- Recusa rodar com o Obsidian aberto — passe `-Force` para ignorar.
- Backups de atalhos vão para `%LOCALAPPDATA%\omnisearch-papao\hotkeys-backups\`.
- `data.json` só é semeado (a partir de `config/data.json.seed`) quando ainda não existe.
- Ativar/desativar o plugin em Community Plugins é passo manual na UI.
- **Android:** Ajustes → Sync → "Sync installed community plugins".
