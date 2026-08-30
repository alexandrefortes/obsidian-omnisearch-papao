<#
.SYNOPSIS
  Installs the Omnisearch Papao build into each vault:
    - copies main.js / manifest.json / styles.css into .obsidian/plugins/omnisearch-papao/
    - seeds data.json from config/data.json.seed only if absent
    - transfers omnisearch:* hotkeys to omnisearch-papao:*
  Does NOT touch community-plugins.json and does NOT disable the official Omnisearch.
#>
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\Move-OmnisearchHotkeys.ps1"

$RepoRoot = Split-Path $PSScriptRoot -Parent

# Edit this list as vaults come and go.
$Vaults = @(
  'C:\Users\alexa\Documents\Claude\Projects\papao'
  'C:\Users\alexa\Documents\Claude\Projects\cognitive-processes-ontology'
  'C:\Users\alexa\Documents\Claude\Projects\principios-empresa-de-base-tecnologica'
)

$pluginId = 'omnisearch-papao'
$artifacts = @('main.js', 'manifest.json', 'styles.css')
foreach ($a in $artifacts) {
  if (-not (Test-Path (Join-Path $RepoRoot "dist\$a"))) {
    throw "missing dist\$a - run 'pnpm build' first"
  }
}

foreach ($vault in $Vaults) {
  if (-not (Test-Path (Join-Path $vault '.obsidian'))) {
    Write-Warning "skip (no .obsidian): $vault"; continue
  }
  Write-Host "== $vault"
  $dest = Join-Path $vault ".obsidian\plugins\$pluginId"
  New-Item -ItemType Directory -Force -Path $dest | Out-Null

  foreach ($a in $artifacts) {
    Copy-Item (Join-Path $RepoRoot "dist\$a") (Join-Path $dest $a) -Force
  }
  Write-Host "  copied: $($artifacts -join ', ')"

  $dataJson = Join-Path $dest 'data.json'
  if (Test-Path $dataJson) {
    Write-Host "  data.json exists - left untouched"
  } else {
    Copy-Item (Join-Path $RepoRoot 'config\data.json.seed') $dataJson -Force
    Write-Host "  data.json seeded"
  }

  Move-OmnisearchHotkeys -HotkeysPath (Join-Path $vault '.obsidian\hotkeys.json')
  Write-Host "  hotkeys: omnisearch:* -> omnisearch-papao:*"
}

Write-Host ""
Write-Host "Done. Next, in each vault's Obsidian UI:"
Write-Host "  1. Settings > Community plugins: disable 'Omnisearch', enable 'Omnisearch Papao'."
Write-Host "  2. Hotkey Ctrl+Shift+F is already moved to 'Omnisearch Papao: Vault search'."
Write-Host "  3. For Android: Settings > Sync > enable 'Sync installed community plugins'."
