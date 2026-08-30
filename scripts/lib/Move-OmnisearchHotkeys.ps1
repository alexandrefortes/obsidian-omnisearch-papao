<#
.SYNOPSIS
  Transfers every "omnisearch:<cmd>" binding in a vault's hotkeys.json to
  "omnisearch-papao:<cmd>" with the same value, deleting the original key.

.DESCRIPTION
  Contract (relied on by sync-to-vaults.ps1 and its test):
    - Idempotent: once every "omnisearch:*" key has been moved, a second run
      is a byte-for-byte no-op -- no write, no backup.
    - Parse -> mutate the object -> serialize. Never edits the JSON as text.

    - Conflict safety (Fix 3): if the target "omnisearch-papao:<cmd>" key
      ALREADY EXISTS, that one binding is left completely alone -- the target
      is NOT overwritten and the source "omnisearch:<cmd>" key is NOT deleted.
      A Write-Warning naming both keys is emitted so the user can reconcile
      them by hand. Every other (non-conflicting) binding still transfers.
      This protects a fork hotkey the user has since customised on a re-run.

    - Backup (Fix 2): before writing, the current hotkeys.json is copied to a
      TIMESTAMPED file in -BackupDir, which lives OUTSIDE the vault (default
      %LOCALAPPDATA%\omnisearch-papao\hotkeys-backups\) so Obsidian Sync never
      propagates it. Every run that changes something creates a NEW backup;
      an earlier backup is never overwritten. No .bak is written next to the
      original any more. A backup is produced ONLY when at least one binding
      is actually moved.

    - Atomic write (Fix 1): the new content is written to a sibling temp file
      which then atomically replaces hotkeys.json ([System.IO.File]::Replace
      on NTFS, or Move-Item -Force as a fallback). A failure part-way (disk
      full, AV lock, Obsidian grabbing the file) never leaves a truncated
      hotkeys.json; the temp file is removed on any failure.

    - A missing or empty file is a silent no-op. A "{}" file, or any file
      with no "omnisearch:*" keys, is a silent no-op with no backup (Fix 4).
    - Invalid JSON is a hard error whose message names the offending file
      (Fix 4), not a raw ConvertFrom-Json stack.

    - Output is UTF-8 WITHOUT a BOM (Obsidian's JSON reader rejects a BOM),
      matching the encoding Obsidian itself writes.

.PARAMETER HotkeysPath
  Path to the vault's .obsidian\hotkeys.json. First positional, mandatory.
  The sync script and its test depend on this name/position.

.PARAMETER BackupDir
  Directory for timestamped backups. Defaults to
  %LOCALAPPDATA%\omnisearch-papao\hotkeys-backups\. Created if absent.
#>
function Move-OmnisearchHotkeys {
  param(
    [Parameter(Mandatory, Position = 0)][string]$HotkeysPath,
    [string]$BackupDir = (Join-Path $env:LOCALAPPDATA 'omnisearch-papao\hotkeys-backups')
  )

  if (-not (Test-Path -LiteralPath $HotkeysPath)) { return }

  $raw = Get-Content -LiteralPath $HotkeysPath -Raw
  if ([string]::IsNullOrWhiteSpace($raw)) { return }

  try {
    $json = $raw | ConvertFrom-Json
  } catch {
    throw "Move-OmnisearchHotkeys: '$HotkeysPath' does not contain valid JSON -- $($_.Exception.Message)"
  }
  if ($null -eq $json) { return }

  # Deviation from the plan: use an explicit ordinal StartsWith instead of
  # `-like 'omnisearch:*'`. Both are correct here -- PowerShell's -like treats
  # ':' and '-' as literals, so 'omnisearch-papao:show-modal' -like 'omnisearch:*'
  # is False -- but StartsWith states the intent with zero wildcard ambiguity
  # and cannot ever match the 'omnisearch-papao:' prefix.
  #
  # @(...) guards the degenerate case: an empty PSCustomObject ({}) yields a
  # single $null from .PSObject.Properties.Name, which would make Where-Object
  # run once with $_ = $null and throw on $null.StartsWith(). The `$null -ne $_`
  # test in the filter drops it.
  $prefix = 'omnisearch:'
  $existing = @($json.PSObject.Properties.Name)
  $toMove = @(
    $existing |
      Where-Object { $null -ne $_ -and $_.StartsWith($prefix, [System.StringComparison]::Ordinal) }
  )
  if ($toMove.Count -eq 0) { return }  # nothing to do -> no write, no backup, idempotent

  $moved = 0
  foreach ($old in $toMove) {
    $cmd = $old.Substring($prefix.Length)
    $new = "omnisearch-papao:$cmd"
    if (@($json.PSObject.Properties.Name) -contains $new) {
      # Fix 3: never clobber a target the user may have customised. Leave both
      # keys untouched and tell the user to resolve it by hand.
      Write-Warning ("hotkeys.json: target '$new' already exists -- leaving both " +
        "'$old' and '$new' as-is. Reconcile them by hand in $HotkeysPath")
      continue
    }
    $value = $json.$old
    $json | Add-Member -NotePropertyName $new -NotePropertyValue $value -Force
    $json.PSObject.Properties.Remove($old)
    $moved++
  }
  if ($moved -eq 0) { return }  # every candidate was a conflict -> nothing changed

  # --- Fix 2: timestamped backup, outside the vault, never overwriting ---
  if (-not (Test-Path -LiteralPath $BackupDir)) {
    New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
  }
  $vaultDir  = Split-Path -Parent (Split-Path -Parent $HotkeysPath)
  $vaultName = Split-Path -Leaf $vaultDir
  if ([string]::IsNullOrWhiteSpace($vaultName)) { $vaultName = 'vault' }
  $vaultName = ($vaultName -replace '[^\w.\-]', '_')
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backupPath = Join-Path $BackupDir "$vaultName-hotkeys-$stamp.json"
  $n = 1
  while (Test-Path -LiteralPath $backupPath) {
    $backupPath = Join-Path $BackupDir "$vaultName-hotkeys-$stamp-$n.json"
    $n++
  }
  Copy-Item -LiteralPath $HotkeysPath -Destination $backupPath
  Write-Host "  hotkeys backup: $backupPath"

  # -Depth 10: PowerShell 5.1's ConvertTo-Json defaults to depth 2, which would
  # truncate the modifiers arrays. Empty arrays round-trip correctly as [] on
  # 5.1 (ConvertFrom-Json yields a 0-length Object[], not $null).
  $text = $json | ConvertTo-Json -Depth 10

  # --- Fix 1: atomic write via a sibling temp file ---
  # BOM-less UTF-8: Set-Content -Encoding utf8 emits a UTF-8 BOM on PS 5.1,
  # which breaks Obsidian's (and Node's) JSON parser.
  $tmp = "$HotkeysPath.tmp-" + [guid]::NewGuid().ToString('N')
  try {
    [System.IO.File]::WriteAllText(
      $tmp, $text, (New-Object System.Text.UTF8Encoding($false)))
    try {
      # Atomic on NTFS; preserves the destination's attributes/ACLs.
      [System.IO.File]::Replace($tmp, $HotkeysPath, $null)
    } catch {
      # Replace unavailable (e.g. non-NTFS, or a transient lock): best-effort.
      Move-Item -LiteralPath $tmp -Destination $HotkeysPath -Force
    }
  } catch {
    if (Test-Path -LiteralPath $tmp) {
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    }
    throw
  }
}
