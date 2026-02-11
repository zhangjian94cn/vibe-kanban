param(
  [int]$FrontendPort = 3000,
  [int]$BackendPort = 3001
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $scriptDir '..')).Path
$logDir = Join-Path $repoRoot '.dev-logs'
$pidFile = Join-Path $logDir 'dev-shell-pids.json'
$stopScript = Join-Path $scriptDir 'stop-dev.ps1'

New-Item -ItemType Directory -Path $logDir -Force | Out-Null

if (Test-Path $stopScript) {
  & $stopScript -FrontendPort $FrontendPort -BackendPort $BackendPort -Quiet
}

$backendBinary = Join-Path $repoRoot 'target\debug\server.exe'
$cargoBinary = Join-Path $env:USERPROFILE '.cargo\bin\cargo.exe'

if (Test-Path $backendBinary) {
  $backendRun = "& '$backendBinary'"
} elseif (Test-Path $cargoBinary) {
  $backendRun = "& '$cargoBinary' run --bin server"
} else {
  $backendRun = 'cargo run --bin server'
}

$backendCommand = @"
Set-Location '$repoRoot'
`$env:VK_ALLOWED_ORIGINS = 'http://localhost:$FrontendPort,http://127.0.0.1:$FrontendPort'
`$env:BACKEND_PORT = '$BackendPort'
`$env:HOST = '127.0.0.1'
$backendRun
"@

$frontendCommand = @"
Set-Location '$repoRoot\frontend'
`$env:BACKEND_PORT = '$BackendPort'
`$env:FRONTEND_PORT = '$FrontendPort'
`$env:VITE_OPEN = 'false'
pnpm.cmd exec vite --port $FrontendPort
"@

$backendShell = Start-Process `
  -FilePath 'powershell.exe' `
  -ArgumentList @('-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $backendCommand) `
  -PassThru

$frontendShell = Start-Process `
  -FilePath 'powershell.exe' `
  -ArgumentList @('-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $frontendCommand) `
  -PassThru

[pscustomobject]@{
  backendShellPid = $backendShell.Id
  frontendShellPid = $frontendShell.Id
  frontendPort = $FrontendPort
  backendPort = $BackendPort
  startedAt = (Get-Date).ToString('o')
} | ConvertTo-Json | Set-Content -Path $pidFile -Encoding UTF8

Write-Host ''
Write-Host 'Dev services started:'
Write-Host "  - Frontend: http://localhost:$FrontendPort"
Write-Host "  - Backend:  http://127.0.0.1:$BackendPort"
Write-Host ''
Write-Host 'To stop, run: .\stop-dev.cmd'
