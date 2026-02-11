param(
  [int]$FrontendPort = 3000,
  [int]$BackendPort = 3001,
  [switch]$Quiet
)

$ErrorActionPreference = 'SilentlyContinue'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path (Join-Path $scriptDir '..')).Path
$pidFile = Join-Path $repoRoot '.dev-logs\dev-shell-pids.json'

$stopped = New-Object System.Collections.Generic.List[string]

if (Test-Path $pidFile) {
  $saved = Get-Content $pidFile -Raw | ConvertFrom-Json
  foreach ($pid in @($saved.backendShellPid, $saved.frontendShellPid)) {
    if ($pid) {
      $proc = Get-Process -Id $pid -ErrorAction SilentlyContinue
      if ($proc) {
        Stop-Process -Id $pid -Force
        $stopped.Add("shell pid=$pid")
      }
    }
  }

  Remove-Item $pidFile -Force
}

foreach ($port in @($FrontendPort, $BackendPort)) {
  $listenerPids = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

  foreach ($pid in $listenerPids) {
    if ($pid -and $pid -ne 0) {
      $proc = Get-Process -Id $pid -ErrorAction SilentlyContinue
      if ($proc) {
        Stop-Process -Id $pid -Force
        $stopped.Add("port=$port pid=$pid")
      }
    }
  }
}

if (-not $Quiet) {
  if ($stopped.Count -eq 0) {
    Write-Host 'No running dev services found.'
  } else {
    Write-Host 'Stopped processes:'
    foreach ($entry in $stopped) {
      Write-Host "  - $entry"
    }
  }
}
