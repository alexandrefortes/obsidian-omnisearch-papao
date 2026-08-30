<#
.SYNOPSIS
  Transfers every "omnisearch:<cmd>" binding in a vault's hotkeys.json to
  "omnisearch-papao:<cmd>" with the same value, deleting the original key.

.DESCRIPTION
  Contract (relied on by sync-to-vaults.ps1 and its test):
    - Idempotent: a second run is a byte-for-byte no-op.
    - Parse -> mutate the object -> serialize. Never edits the JSON as text.
    - Backs up to "<path>.bak" before writing, but ONLY when there is
      something to move (a file with no "omnisearch:*" keys is left
      untouched and no .bak is produced).
    - A missing or empty file is a silent no-op.
    - Output is UTF-8 WITHOUT a BOM (Obsidian's JSON reader rejects a BOM),
      matching the encoding Obsidian itself writes.
#>
function Move-OmnisearchHotkeys {
  param([Parameter(Mandatory)][string]$HotkeysPath)

  if (-not (Test-Path -LiteralPath $HotkeysPath)) { return }

  $raw = Get-Content -LiteralPath $HotkeysPath -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { return }

  $json = $raw | ConvertFrom-Json

  # Deviation from the plan: use an explicit ordinal StartsWith instead of
  # `-like 'omnisearch:*'`. Both are correct here -- PowerShell's -like treats
  # ':' and '-' as literals, so 'omnisearch-papao:show-modal' -like 'omnisearch:*'
  # is False (proven in the task run) -- but StartsWith states the intent with
  # zero wildcard ambiguity and cannot ever match the 'omnisearch-papao:' prefix.
  $prefix = 'omnisearch:'
  $toMove = @(
    $json.PSObject.Properties.Name |
      Where-Object { $_.StartsWith($prefix, [System.StringComparison]::Ordinal) }
  )
  if ($toMove.Count -eq 0) { return }  # nothing to do -> no write, stays idempotent

  foreach ($old in $toMove) {
    $cmd = $old.Substring($prefix.Length)
    $new = "omnisearch-papao:$cmd"
    $value = $json.$old
    if ($json.PSObject.Properties.Name -contains $new) {
      $json.PSObject.Properties.Remove($new)
    }
    $json | Add-Member -NotePropertyName $new -NotePropertyValue $value -Force
    $json.PSObject.Properties.Remove($old)
  }

  Copy-Item -LiteralPath $HotkeysPath -Destination "$HotkeysPath.bak" -Force

  # -Depth 10: PowerShell 5.1's ConvertTo-Json defaults to depth 2, which would
  # truncate the modifiers arrays. Empty arrays round-trip correctly as [] on
  # 5.1 (ConvertFrom-Json yields a 0-length Object[], not $null).
  $text = $json | ConvertTo-Json -Depth 10

  # Deviation from the plan: Set-Content -Encoding utf8 emits a UTF-8 BOM on
  # PowerShell 5.1, which breaks Obsidian's (and Node's) JSON parser. Write
  # BOM-less UTF-8 to match what the real hotkeys.json files use.
  [System.IO.File]::WriteAllText(
    $HotkeysPath, $text, (New-Object System.Text.UTF8Encoding($false)))
}
