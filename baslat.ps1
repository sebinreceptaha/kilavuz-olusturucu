$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$port = 5317
$url = "http://localhost:$port"
# Ayri tarayici profili: sadece bu uygulamanin penceresi kapatilir, diger sekmelere dokunulmaz
$profileDir = Join-Path $env:TEMP 'kilavuz-olusturucu-tarayici'

$all = @{}
Get-CimInstance Win32_Process | ForEach-Object { $all[[int]$_.ProcessId] = $_ }

$own = @{}
$p = $all[$PID]
while ($p -and -not $own[[int]$p.ProcessId]) {
    $own[[int]$p.ProcessId] = $true
    $p = $all[[int]$p.ParentProcessId]
}

function Stop-Tree($id) { cmd /c "taskkill /PID $id /T /F >nul 2>&1" }

$all.Values |
    Where-Object { $_.Name -in 'brave.exe', 'msedge.exe' -and $_.CommandLine -like "*$profileDir*" } |
    ForEach-Object { Stop-Tree $_.ProcessId }

# Bu klasorun onceki sunucusunu, onu acan cmd penceresiyle birlikte kapat
$servers = $all.Values | Where-Object {
    $_.Name -eq 'node.exe' -and $_.CommandLine -like "*$PSScriptRoot\node_modules*vite*"
}
foreach ($server in $servers) {
    $top = $server
    while ($true) {
        $parent = $all[[int]$top.ParentProcessId]
        if (-not $parent -or $own[[int]$parent.ProcessId]) { break }
        $isLauncher = $parent.Name -in 'cmd.exe', 'node.exe' -or $parent.CommandLine -like '*baslat.ps1*'
        if (-not $isLauncher) { break }
        $top = $parent
    }
    Stop-Tree $top.ProcessId
}

if (-not (Test-Path node_modules)) {
    npm.cmd install
    if ($LASTEXITCODE -ne 0) { exit 1 }
}

$vite = Start-Process npm.cmd -ArgumentList "run dev -- --port $port --strictPort" -NoNewWindow -PassThru

$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready -and -not $vite.HasExited; $i++) {
    Start-Sleep -Milliseconds 500
    try { $ready = (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch {}
}
if (-not $ready) {
    Write-Host "Sunucu baslatilamadi. $port portu baska bir programda olabilir."
    if (-not $vite.HasExited) { Stop-Tree $vite.Id }
    exit 1
}

$browser = @(
    "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe"
    "${env:ProgramFiles(x86)}\BraveSoftware\Brave-Browser\Application\brave.exe"
    "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe"
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($browser) {
    Start-Process $browser -ArgumentList "--app=$url", "--user-data-dir=`"$profileDir`"", '--no-first-run'
} else {
    Start-Process $url
}

$vite.WaitForExit()
