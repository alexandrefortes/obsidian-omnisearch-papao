# Tests for Move-OmnisearchHotkeys (the hotkey-transfer half of sync-to-vaults.ps1).
# Run:  powershell -NoProfile -File scripts/test-sync-to-vaults.ps1
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\lib\Move-OmnisearchHotkeys.ps1"

$tmp = Join-Path $env:TEMP ("papao-hk-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null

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

Move-OmnisearchHotkeys -HotkeysPath $hk
$o = Get-Content $hk -Raw | ConvertFrom-Json
Assert ($null -ne $o.'omnisearch-papao:show-modal') "omnisearch-papao:show-modal created"
Assert ($o.'omnisearch-papao:show-modal'[0].key -eq 'F') "value preserved (key F)"
Assert (-not ($o.PSObject.Properties.Name -contains 'omnisearch:show-modal')) "original omnisearch:show-modal deleted"
Assert ($null -ne $o.'darlal-switcher-plus:switcher-plus:open') "switcher-plus entry untouched"
Assert ($null -ne $o.'workspace:close') "workspace:close untouched"
Assert (Test-Path "$hk.bak") "backup written"

# --- case 2: idempotent (second run changes nothing) ---
"case 2: idempotent"
$before = Get-Content $hk -Raw
Move-OmnisearchHotkeys -HotkeysPath $hk
$after = Get-Content $hk -Raw
Assert ($before -eq $after) "second run is a no-op"

# --- case 3: missing file is a no-op, no throw ---
"case 3: missing file"
Move-OmnisearchHotkeys -HotkeysPath (Join-Path $tmp 'does-not-exist.json')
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
Move-OmnisearchHotkeys -HotkeysPath $hk4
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
Move-OmnisearchHotkeys -HotkeysPath $hk5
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
Move-OmnisearchHotkeys -HotkeysPath $hk6
$o6 = Get-Content $hk6 -Raw | ConvertFrom-Json
Assert ($null -ne $o6.'omnisearch-papao:show-modal') "show-modal transferred"
Assert ($null -ne $o6.'omnisearch-papao:show-in-folder') "show-in-folder transferred"
Assert (@($o6.'omnisearch-papao:show-in-folder').Count -eq 2) "multi-entry array keeps both entries"
Assert (-not ($o6.PSObject.Properties.Name -contains 'omnisearch:show-modal')) "no leftover omnisearch:show-modal"
Assert (-not ($o6.PSObject.Properties.Name -contains 'omnisearch:show-in-folder')) "no leftover omnisearch:show-in-folder"
Assert ($o6.'omnisearch-papao:already-there'[0].key -eq 'P') "pre-existing omnisearch-papao:* key not clobbered"

# --- case 7: no omnisearch:* keys -> file untouched byte-for-byte, no .bak ---
"case 7: nothing to do"
$hk7 = Join-Path $tmp 'case7.json'
@'
{
  "global-search:open": [],
  "editor:toggle-source": [ { "modifiers": ["Mod"], "key": "R" } ]
}
'@ | Set-Content -Encoding utf8 $hk7
$b7before = [System.IO.File]::ReadAllBytes($hk7)
Move-OmnisearchHotkeys -HotkeysPath $hk7
$b7after = [System.IO.File]::ReadAllBytes($hk7)
Assert (@(Compare-Object $b7before $b7after -SyncWindow 0).Count -eq 0) "file byte-for-byte unchanged"
Assert (-not (Test-Path "$hk7.bak")) "no .bak written when there is nothing to move"

"ALL PASS"
}
finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
