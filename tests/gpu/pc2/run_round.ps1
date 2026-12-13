# סבב מדידה מלא ב-pc2. שימוש: powershell -File .pc2/run_round.ps1 -Cur play -Prev .wt/prev/play [-Stage all|check|rest]
param(
  [string]$Cur = 'play',
  [string]$Prev = '.wt/prev/play',
  [string]$Stage = 'all'
)
$ErrorActionPreference = 'Continue'
$env:Path = "C:\Program Files\nodejs;" + $env:Path
$env:TC3D_GPU = '1'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Step($label, [string[]]$a) {
  Write-Output "=== $label $(Get-Date -Format HH:mm:ss)"
  & node .pc2/round.mjs @a 2>&1 | Select-Object -Last 3 | ForEach-Object { "$_" }
}

if ($Stage -in 'all', 'check') {
  Write-Output "=== smoke $(Get-Date -Format HH:mm:ss)"
  node tests/smoke/smoke.mjs --no-build 2>&1 | Out-File -Encoding utf8 .pc2/out/cur_smoke.txt
  Get-Content .pc2/out/cur_smoke.txt -Tail 1
  Write-Output "=== shots $(Get-Date -Format HH:mm:ss)"
  node tests/shots/shots.mjs 2>&1 | Out-File -Encoding utf8 .pc2/out/cur_shots.txt
  Get-Content .pc2/out/cur_shots.txt -Tail 2
  Step 'drive cur d12' @('drive', '--tag', 'cur', '--dist', $Cur, '--name', 'd12', '--tod', '12')
}
if ($Stage -in 'all', 'rest') {
  Step 'play cur 1'  @('play', '--tag', 'cur',  '--dist', $Cur,  '--name', '1')
  Step 'play prev 1' @('play', '--tag', 'prev', '--dist', $Prev, '--name', '1')
  Step 'play prev 2' @('play', '--tag', 'prev', '--dist', $Prev, '--name', '2')
  Step 'play cur 2'  @('play', '--tag', 'cur',  '--dist', $Cur,  '--name', '2')
  Step 'drive prev d12'   @('drive', '--tag', 'prev', '--dist', $Prev, '--name', 'd12', '--tod', '12')
  Step 'drive prev d22'   @('drive', '--tag', 'prev', '--dist', $Prev, '--name', 'd22', '--tod', '22')
  Step 'drive cur d22'    @('drive', '--tag', 'cur',  '--dist', $Cur,  '--name', 'd22', '--tod', '22')
  Step 'drive prev d12aq' @('drive', '--tag', 'prev', '--dist', $Prev, '--name', 'd12aq', '--tod', '12', '--aq')
  Step 'drive cur d12aq'  @('drive', '--tag', 'cur',  '--dist', $Cur,  '--name', 'd12aq', '--tod', '12', '--aq')
  Step 'probe cur' @('probe', '--tag', 'cur', '--dist', $Cur)
  Step 'spots cur def'  @('spots', '--tag', 'cur', '--dist', $Cur, '--name', 'def')
  Step 'spots cur high' @('spots', '--tag', 'cur', '--dist', $Cur, '--name', 'high', '--rq', 'high')
  Step 'black cur def'    @('black', '--tag', 'cur', '--dist', $Cur, '--name', 'def')
  Step 'black cur high'   @('black', '--tag', 'cur', '--dist', $Cur, '--name', 'high', '--extra', '&rq=high')
  Step 'black cur nopost' @('black', '--tag', 'cur', '--dist', $Cur, '--name', 'nopost', '--extra', '&rdbg=nopost')
}
Write-Output "=== end $(Get-Date -Format HH:mm:ss)"
