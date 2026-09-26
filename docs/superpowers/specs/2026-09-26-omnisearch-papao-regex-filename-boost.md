# Spec — boost por regex no nome do arquivo (Omnisearch Papão)

**Data:** 2026-09-26

**Status:** implementada em `1.30.1-papao.4`
**Escopo:** `obsidian-omnisearch-papao`

## Objetivo

Permitir que a pessoa configure pela interface uma regex para reconhecer nomes de arquivo e um multiplicador de score para os resultados correspondentes. Exemplo: regex `^\+` e peso `3` dão prioridade a notas cujo nome começa com `+`.

## Comportamento

- Adicionar à seção **Results weighting** um campo de texto para a regex e um slider para o multiplicador.
- Aplicar a regra ao nome-base do arquivo, sem extensão e sem diretórios. A comparação não diferencia maiúsculas de minúsculas.
- Aplicar o multiplicador ao score dos resultados que correspondem à regex, antes da ordenação final. O valor `1` não altera o ranking; valores acima de `1` aumentam o score; valores abaixo de `1` reduzem o score.
- Deixar a regex vazia por padrão, mantendo a regra desativada para instalações existentes e novas.
- Recompilar a regex quando a configuração mudar, não para cada resultado.
- Usar a sintaxe de regex JavaScript, sem diferenciar maiúsculas de minúsculas. Uma regex inválida não deve interromper a busca nem alterar scores; a interface deve mostrar um aviso e preservar o texto para correção.
- Limitar o padrão a 128 caracteres e rejeitar padrões com repetição aninhada ou mais de dois operadores de repetição, reduzindo o risco de travar a interface com backtracking excessivo.

## Interface

Na seção **Results weighting**, incluir:

1. **Filename regex** — campo de texto com exemplo `^\+`; descrição informa que o padrão é aplicado ao nome sem extensão e que `1` desativa o multiplicador.
2. **Filename regex weight** — slider com mínimo `0.1`, máximo `10`, incremento `0.1` e padrão `1`.

Mostrar o estado de regex inválida junto ao campo, sem limpar a configuração digitada. Salvar a configuração com o mecanismo existente do plugin.

## Configuração e compatibilidade

- Acrescentar campos opcionais ao tipo de configurações e fornecer defaults em `getDefaultSettings()`.
- Ao carregar configurações antigas sem esses campos, usar regex vazia e peso `1`.
- Não alterar o peso global do nome do arquivo nem a configuração de propriedades customizadas.
- Não adicionar dependências.

## Implementação esperada

- Aplicar a regra no pós-processamento de resultados em `src/search/search-engine.ts`, perto dos outros ajustes de score por documento.
- Manter a validação/compilação da regex em uma função pequena e testável; nunca deixar `RegExp` inválida escapar para o fluxo de busca.
- Atualizar a interface em `src/settings/settings-weighting.ts` e os tipos/defaults em `src/settings/utils.ts` e `src/settings/index.ts`.

## Critérios de aceite

- Uma nota chamada `+ Ideia.md` corresponde a `^\+` e recebe o multiplicador configurado.
- Uma nota chamada `Ideia + importante.md` não corresponde a `^\+`.
- O texto do diretório e a extensão não influenciam a correspondência.
- Peso `1` preserva o score original; pesos abaixo e acima de `1` reduzem e aumentam o score, respectivamente.
- Uma regex inválida mostra aviso, não quebra a busca e não altera scores.
- Instalações com `data.json` antigo carregam sem erro e começam com a regra desativada.
- A configuração persiste ao fechar e reabrir as opções do plugin.
- A regra altera o ranking da busca no vault. A busca dentro de arquivo fica fora do escopo, pois ordena trechos de um único arquivo, não notas do vault.

## Fora de escopo

- Múltiplas regras, captura de grupos, opções avançadas de flags ou regex por pasta.
- Alteração de títulos exibidos, conteúdo indexado ou nomes de notas.
- Reindexação do vault: o boost usa o caminho já associado a cada resultado.
