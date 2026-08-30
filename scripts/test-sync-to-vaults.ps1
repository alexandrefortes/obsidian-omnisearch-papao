# Tests for Move-OmnisearchHotkeys (the hotkey-transfer half of sync-to-vaults.ps1).
# Run:  powershell -NoProfile -File scripts/test-sync-to-vaults.ps1
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\Move-OmnisearchHotkeys.ps1"

$tmp = Join-Path $env:TEMP ("papao-hk-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null

# Default backup dir for cases that don't care about exact backup counts.
$bak = Join-Path $tmp '_backups'

function Assert($cond, $msg) { if (-not $cond) { throw "FAIL: $msg" } else { "  ok: $msg" } }

try {

# --- case 1: transfers omnisearch:* and deletes originals, leaves others ---
"case 1: transfer + delete original, others untouched"
$hk = Join-Path $tmp 'case1.json'
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ],
  "darlal-switcher-plus:switcher-plus:open": [ { "modifiers": ["Mod","Shift"], "key": "O" } ],
  "workspace:close": [ { "modifiers": ["Mod"], "key": "F4" } ]
}
'@ | Set-Content -Encoding utf8 $hk

Move-OmnisearchHotkeys -HotkeysPath $hk -BackupDir $bak
$o = Get-Content $hk -Raw | ConvertFrom-Json
Assert ($null -ne $o.'omnisearch-papao:show-modal') "omnisearch-papao:show-modal created"
Assert ($o.'omnisearch-papao:show-modal'[0].key -eq 'F') "value preserved (key F)"
Assert (-not ($o.PSObject.Properties.Name -contains 'omnisearch:show-modal')) "original omnisearch:show-modal deleted"
Assert ($null -ne $o.'darlal-switcher-plus:switcher-plus:open') "switcher-plus entry untouched"
Assert ($null -ne $o.'workspace:close') "workspace:close untouched"
Assert (-not (Test-Path "$hk.bak")) "no legacy .bak next to the file"
Assert (@(Get-ChildItem $bak -Filter '*.json').Count -ge 1) "backup written into -BackupDir"

# --- case 2: idempotent (second run changes nothing) ---
"case 2: idempotent"
$before = Get-Content $hk -Raw
$bakCount2 = @(Get-ChildItem $bak -Filter '*.json').Count
Move-OmnisearchHotkeys -HotkeysPath $hk -BackupDir $bak
$after = Get-Content $hk -Raw
Assert ($before -eq $after) "second run is a no-op"
Assert (@(Get-ChildItem $bak -Filter '*.json').Count -eq $bakCount2) "no new backup on a no-op run"

# --- case 3: missing file is a no-op, no throw ---
"case 3: missing file"
Move-OmnisearchHotkeys -HotkeysPath (Join-Path $tmp 'does-not-exist.json') -BackupDir $bak
Assert $true "missing hotkeys.json handled gracefully"

# --- case 4: empty-array bindings preserved as [] not null ---
"case 4: empty arrays preserved"
$hk4 = Join-Path $tmp 'case4.json'
@'
{
  "global-search:open": [],
  "omnisearch:noop": [],
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ]
}
'@ | Set-Content -Encoding utf8 $hk4
Move-OmnisearchHotkeys -HotkeysPath $hk4 -BackupDir $bak
$o4 = Get-Content $hk4 -Raw | ConvertFrom-Json
Assert ($o4.PSObject.Properties.Name -contains 'global-search:open') "untransferred [] key still present"
Assert (@($o4.'global-search:open').Count -eq 0) "untransferred [] still an empty array"
Assert ($o4.PSObject.Properties.Name -contains 'omnisearch-papao:noop') "transferred [] key present under new name"
Assert (@($o4.'omnisearch-papao:noop').Count -eq 0) "transferred [] still an empty array"
Assert (-not ($o4.PSObject.Properties.Name -contains 'omnisearch:noop')) "original omnisearch:noop deleted"
node -e "const o=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')); if(!Array.isArray(o['global-search:open'])) process.exit(1); if(!Array.isArray(o['omnisearch-papao:noop'])) process.exit(1);" $hk4
Assert ($LASTEXITCODE -eq 0) "empty arrays serialized as JSON [] (node-verified)"

# --- case 5: no BOM, and a non-PowerShell JSON parser (Node) accepts it ---
"case 5: no BOM, Node-parseable"
$hk5 = Join-Path $tmp 'case5.json'
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ]
}
'@ | Set-Content -Encoding utf8 $hk5
Move-OmnisearchHotkeys -HotkeysPath $hk5 -BackupDir $bak
$b5 = [System.IO.File]::ReadAllBytes($hk5)
$hasBom = ($b5.Length -ge 3 -and $b5[0] -eq 0xEF -and $b5[1] -eq 0xBB -and $b5[2] -eq 0xBF)
Assert (-not $hasBom) "output has no UTF-8 BOM"
node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $hk5
Assert ($LASTEXITCODE -eq 0) "Node JSON.parse accepts the written file"

# --- case 6: multiple omnisearch:* bindings + multi-entry arrays; papao keys untouched ---
"case 6: multiple bindings, multi-entry arrays, no self-match"
$hk6 = Join-Path $tmp 'case6.json'
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ],
  "omnisearch:show-in-folder": [ { "modifiers": ["Alt"], "key": "1" }, { "modifiers": ["Ctrl"], "key": "2" } ],
  "omnisearch-papao:already-there": [ { "modifiers": ["Mod"], "key": "P" } ],
  "editor:toggle-source": [ { "modifiers": ["Mod"], "key": "R" } ]
}
'@ | Set-Content -Encoding utf8 $hk6
Move-OmnisearchHotkeys -HotkeysPath $hk6 -BackupDir $bak
$o6 = Get-Content $hk6 -Raw | ConvertFrom-Json
Assert ($null -ne $o6.'omnisearch-papao:show-modal') "show-modal transferred"
Assert ($null -ne $o6.'omnisearch-papao:show-in-folder') "show-in-folder transferred"
Assert (@($o6.'omnisearch-papao:show-in-folder').Count -eq 2) "multi-entry array keeps both entries"
Assert (-not ($o6.PSObject.Properties.Name -contains 'omnisearch:show-modal')) "no leftover omnisearch:show-modal"
Assert (-not ($o6.PSObject.Properties.Name -contains 'omnisearch:show-in-folder')) "no leftover omnisearch:show-in-folder"
Assert ($o6.'omnisearch-papao:already-there'[0].key -eq 'P') "pre-existing (non-conflicting) omnisearch-papao:* key not clobbered"

# --- case 7: no omnisearch:* keys -> file untouched byte-for-byte, no backup ---
"case 7: nothing to do"
$hk7 = Join-Path $tmp 'case7.json'
$bak7 = Join-Path $tmp 'bak7'
@'
{
  "global-search:open": [],
  "editor:toggle-source": [ { "modifiers": ["Mod"], "key": "R" } ]
}
'@ | Set-Content -Encoding utf8 $hk7
$b7before = [System.IO.File]::ReadAllBytes($hk7)
Move-OmnisearchHotkeys -HotkeysPath $hk7 -BackupDir $bak7
$b7after = [System.IO.File]::ReadAllBytes($hk7)
Assert (@(Compare-Object $b7before $b7after -SyncWindow 0).Count -eq 0) "file byte-for-byte unchanged"
Assert (-not (Test-Path "$hk7.bak")) "no .bak written when there is nothing to move"
Assert (-not (Test-Path $bak7)) "no backup dir created when there is nothing to move"

# --- case 8 (Fix 1): no stray temp file beside hotkeys.json after a successful run ---
"case 8: atomic write leaves no sibling temp file"
$dir8 = Join-Path $tmp 'case8\.obsidian'
New-Item -ItemType Directory -Path $dir8 | Out-Null
$hk8 = Join-Path $dir8 'hotkeys.json'
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ]
}
'@ | Set-Content -Encoding utf8 $hk8
Move-OmnisearchHotkeys -HotkeysPath $hk8 -BackupDir $bak
$siblings = @(Get-ChildItem $dir8 -Force | Select-Object -ExpandProperty Name)
Assert ($siblings.Count -eq 1 -and $siblings[0] -eq 'hotkeys.json') "only hotkeys.json remains in the vault dir (no .tmp-*, no .bak)"
$b8 = [System.IO.File]::ReadAllBytes($hk8)
$hasBom8 = ($b8.Length -ge 3 -and $b8[0] -eq 0xEF -and $b8[1] -eq 0xBB -and $b8[2] -eq 0xBF)
Assert (-not $hasBom8) "atomically-written file is still BOM-less"
node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $hk8
Assert ($LASTEXITCODE -eq 0) "atomically-written file is still Node-parseable"

# --- case 9 (Fix 2): timestamped backup in -BackupDir; two runs -> two backups, neither overwritten ---
"case 9: timestamped backups, never overwritten"
$dir9 = Join-Path $tmp 'case9\.obsidian'
New-Item -ItemType Directory -Path $dir9 | Out-Null
$hk9 = Join-Path $dir9 'hotkeys.json'
$bak9 = Join-Path $tmp 'bak9'
$mk9 = {
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ]
}
'@ | Set-Content -Encoding utf8 $hk9
}
& $mk9
Move-OmnisearchHotkeys -HotkeysPath $hk9 -BackupDir $bak9
$after1 = @(Get-ChildItem $bak9 -Filter '*.json')
Assert ($after1.Count -eq 1) "first run wrote exactly one backup"
Assert ($after1[0].Name -match '-hotkeys-\d{8}-\d{6}') "backup name carries a yyyyMMdd-HHmmss stamp"
Assert ($after1[0].Name -match '^case9-') "backup name carries the vault name"
$firstBytes = [System.IO.File]::ReadAllBytes($after1[0].FullName)
# re-seed a transferable key and run again
& $mk9
Move-OmnisearchHotkeys -HotkeysPath $hk9 -BackupDir $bak9
$after2 = @(Get-ChildItem $bak9 -Filter '*.json')
Assert ($after2.Count -eq 2) "second run produced a SECOND backup (two total)"
$stillFirst = $after2 | Where-Object { $_.Name -eq $after1[0].Name }
Assert ($null -ne $stillFirst) "the first backup file still exists"
$sameBytes = @(Compare-Object $firstBytes ([System.IO.File]::ReadAllBytes($stillFirst.FullName)) -SyncWindow 0).Count -eq 0
Assert $sameBytes "the first backup's contents were not overwritten"
Assert (-not (Test-Path "$hk9.bak")) "no .bak next to the original inside the vault"

# --- case 10 (Fix 3): pre-existing DIFFERENT target is not clobbered; source kept; warning; others transfer ---
"case 10: conflicting target preserved, non-conflicting sibling still transfers"
$hk10 = Join-Path $tmp 'case10.json'
@'
{
  "omnisearch:show-modal": [ { "modifiers": ["Mod","Shift"], "key": "F" } ],
  "omnisearch-papao:show-modal": [ { "modifiers": ["Alt"], "key": "G" } ],
  "omnisearch:other": [ { "modifiers": ["Mod"], "key": "J" } ]
}
'@ | Set-Content -Encoding utf8 $hk10
Move-OmnisearchHotkeys -HotkeysPath $hk10 -BackupDir $bak -WarningVariable w10 -WarningAction SilentlyContinue
$o10 = Get-Content $hk10 -Raw | ConvertFrom-Json
Assert ($o10.'omnisearch-papao:show-modal'[0].key -eq 'G') "pre-existing omnisearch-papao:show-modal binding unchanged"
Assert ($o10.'omnisearch-papao:show-modal'[0].modifiers[0] -eq 'Alt') "pre-existing binding's modifiers unchanged"
Assert ($o10.PSObject.Properties.Name -contains 'omnisearch:show-modal') "conflicting source key still present"
Assert (@($w10).Count -ge 1) "a warning was emitted for the conflict"
Assert ("$w10" -match 'omnisearch:show-modal' -and "$w10" -match 'omnisearch-papao:show-modal') "warning names both keys"
Assert ($null -ne $o10.'omnisearch-papao:other') "non-conflicting omnisearch:other transferred"
Assert ($o10.'omnisearch-papao:other'[0].key -eq 'J') "non-conflicting binding value preserved"
Assert (-not ($o10.PSObject.Properties.Name -contains 'omnisearch:other')) "non-conflicting source key removed"

# --- case 11 (Fix 4): {} is a clean no-op; invalid JSON throws naming the file ---
"case 11: degenerate input"
$hk11 = Join-Path $tmp 'case11.json'
$bak11 = Join-Path $tmp 'bak11'
'{}' | Set-Content -Encoding utf8 $hk11
$b11before = [System.IO.File]::ReadAllBytes($hk11)
Move-OmnisearchHotkeys -HotkeysPath $hk11 -BackupDir $bak11
$b11after = [System.IO.File]::ReadAllBytes($hk11)
Assert (@(Compare-Object $b11before $b11after -SyncWindow 0).Count -eq 0) "{} file left byte-for-byte unchanged"
Assert (-not (Test-Path $bak11)) "{} file produced no backup"

$hk11b = Join-Path $tmp 'case11-bad.json'
'{ this is not json' | Set-Content -Encoding utf8 $hk11b
$threw = $false
try {
  Move-OmnisearchHotkeys -HotkeysPath $hk11b -BackupDir $bak11
} catch {
  $threw = $true
  $err11 = $_.Exception.Message
}
Assert $threw "invalid JSON throws"
Assert ($err11 -like "*case11-bad.json*") "the error message names the offending file"

# --- round-trip fidelity: real papao vault hotkeys.json as a fixture (copied, never edited) ---
"case 12: round-trip fidelity against the real papao hotkeys.json"
$realHk = 'C:\Users\alexa\Documents\Claude\Projects\papao\.obsidian\hotkeys.json'
if (Test-Path -LiteralPath $realHk) {
  $fixDir = Join-Path $tmp 'papao-copy\.obsidian'
  New-Item -ItemType Directory -Path $fixDir | Out-Null
  $hk12 = Join-Path $fixDir 'hotkeys.json'
  Copy-Item -LiteralPath $realHk -Destination $hk12
  $orig = Get-Content $hk12 -Raw | ConvertFrom-Json
  $origNonOmni = @($orig.PSObject.Properties.Name | Where-Object { -not $_.StartsWith('omnisearch:', [System.StringComparison]::Ordinal) })

  Move-OmnisearchHotkeys -HotkeysPath $hk12 -BackupDir $bak
  $new = Get-Content $hk12 -Raw | ConvertFrom-Json

  foreach ($k in $origNonOmni) {
    $a = $orig.$k | ConvertTo-Json -Depth 10 -Compress
    $b = $new.$k  | ConvertTo-Json -Depth 10 -Compress
    Assert ($a -eq $b) "non-omnisearch key '$k' survived with an identical value"
  }
  Assert ($new.PSObject.Properties.Name -contains 'global-search:open') "global-search:open still present"
  Assert (@($new.'global-search:open').Count -eq 0) "global-search:open is still []"
  $sw = $new.'darlal-switcher-plus:switcher-plus:open'
  Assert ($null -ne $sw) "darlal-switcher-plus:switcher-plus:open still present"
  Assert (@($sw[0].modifiers).Count -eq 2) "darlal-switcher-plus keeps both modifiers"
  Assert ((@($sw[0].modifiers) -contains 'Mod') -and (@($sw[0].modifiers) -contains 'Shift')) "darlal-switcher-plus modifiers are still Mod+Shift"
  if ($orig.PSObject.Properties.Name -contains 'omnisearch:show-modal') {
    Assert ($new.PSObject.Properties.Name -contains 'omnisearch-papao:show-modal') "omnisearch:show-modal was transferred"
    Assert ("$($new.'omnisearch-papao:show-modal' | ConvertTo-Json -Compress -Depth 10)" -eq "$($orig.'omnisearch:show-modal' | ConvertTo-Json -Compress -Depth 10)") "transferred value byte-identical"
  }
  node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" $hk12
  Assert ($LASTEXITCODE -eq 0) "fixture output is Node-parseable"
} else {
  "  skip: real papao hotkeys.json not found"
}

"ALL PASS"
}
finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
