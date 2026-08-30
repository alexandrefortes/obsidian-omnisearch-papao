<#
.SYNOPSIS
  Installs the Omnisearch Papao build into each vault:
    - copies main.js / manifest.json / styles.css into .obsidian/plugins/omnisearch-papao/
    - seeds data.json from config/data.json.seed only if absent
    - transfers omnisearch:* hotkeys to omnisearch-papao:*
  Does NOT touch community-plugins.json and does NOT disable the official Omnisearch.

  Safe to re-run unattended: each vault is isolated in its own try/catch, so one
  failing vault (Obsidian holding a file, malformed JSON, read-only dir) no longer
  aborts the run and silently skips the others. A per-vault summary is printed at
  the end and the script exits non-zero if any vault failed.

.PARAMETER Force
  Proceed even when Obsidian is running. By default the script refuses to run
  while an Obsidian process is detected, because Obsidian caches config in memory
  and rewrites hotkeys.json on its next flush, which would clobber the transfer.

.PARAMETER Vaults
  One or more vault root directories. If omitted, the script reads
  config/vaults.local.psd1, which is intentionally ignored by Git.
#>
param(
  [switch]$Force,
  [string[]]$Vaults = @()
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\Move-OmnisearchHotkeys.ps1"

$RepoRoot = Split-Path $PSScriptRoot -Parent

if ($Vaults.Count -eq 0) {
  $localConfigPath = Join-Path $RepoRoot 'config\vaults.local.psd1'
  if (Test-Path -LiteralPath $localConfigPath) {
    $localConfig = Import-PowerShellDataFile -LiteralPath $localConfigPath
    $Vaults = @($localConfig.Vaults)
  }
}

if ($Vaults.Count -eq 0) {
  throw "No vaults configured. Pass -Vaults <path...> or copy config/vaults.example.psd1 to config/vaults.local.psd1."
}

# --- Fix 6: refuse to run while Obsidian is open (unless -Force) ---
$obsidian = Get-Process -Name Obsidian -ErrorAction SilentlyContinue
if ($obsidian) {
  Write-Warning "Obsidian is running. It caches config in memory and rewrites hotkeys.json on its next flush, which can clobber this sync."
  if (-not $Force) {
    Write-Warning "Close Obsidian and re-run, or pass -Force to override."
    exit 2
  }
  Write-Warning "-Force given: proceeding anyway."
}

$pluginId = 'omnisearch-papao'
$artifacts = @('main.js', 'manifest.json', 'styles.css')
foreach ($a in $artifacts) {
  if (-not (Test-Path (Join-Path $RepoRoot "dist\$a"))) {
    throw "missing dist\$a - run 'pnpm build' first"
  }
}

$results = @()

foreach ($vault in $Vaults) {
  $name = Split-Path -Leaf $vault
  if (-not (Test-Path (Join-Path $vault '.obsidian'))) {
    Write-Warning "skip (no .obsidian): $vault"
    $results += [pscustomobject]@{ Vault = $name; Status = 'SKIPPED'; Reason = 'no .obsidian directory' }
    continue
  }

  Write-Host "== $vault"
  try {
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

    $results += [pscustomobject]@{ Vault = $name; Status = 'OK'; Reason = '' }
  }
  catch {
    Write-Warning "  FAILED: $($_.Exception.Message)"
    $results += [pscustomobject]@{ Vault = $name; Status = 'FAILED'; Reason = $_.Exception.Message }
  }
}

Write-Host ""
Write-Host "Summary:"
foreach ($r in $results) {
  $line = "  {0,-8} {1}" -f $r.Status, $r.Vault
  if ($r.Reason) { $line += " -- $($r.Reason)" }
  Write-Host $line
}

$failed = @($results | Where-Object { $_.Status -eq 'FAILED' })

Write-Host ""
Write-Host "Done. Next, in each vault's Obsidian UI:"
Write-Host "  1. Settings > Community plugins: disable 'Omnisearch', enable 'Omnisearch Papao'."
Write-Host "  2. Hotkey Ctrl+Shift+F is already moved to 'Omnisearch Papao: Vault search'."
Write-Host "  3. For Android: Settings > Sync > enable 'Sync installed community plugins'."

if ($failed.Count -gt 0) {
  Write-Host ""
  Write-Warning "$($failed.Count) vault(s) failed; see the summary above."
  exit 1
}
