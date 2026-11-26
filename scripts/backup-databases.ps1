param(
  [string]$BackupRoot = ".\backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"

foreach ($container in @("isohaccp_customer_postgres", "isohaccp_staff_postgres")) {
  $running = docker inspect -f "{{.State.Running}}" $container 2>$null
  if ($LASTEXITCODE -ne 0 -or $running -ne "true") {
    throw "Container '$container' is not running; aborting dual-DB backup."
  }
}

$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd_HHmmss")
$targetDir = Join-Path $BackupRoot $stamp
New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

$custFile = Join-Path $targetDir "isohaccp_customer_$stamp.sql"
$staffFile = Join-Path $targetDir "isohaccp_staff_$stamp.sql"

$custProc = Start-Process -FilePath "docker" `
  -ArgumentList @("exec", "isohaccp_customer_postgres", "pg_dump", "-U", "postgres", "-d", "isohaccp_customer", "--no-owner", "--clean", "--if-exists") `
  -RedirectStandardOutput $custFile `
  -NoNewWindow -Wait -PassThru
if ($custProc.ExitCode -ne 0) { throw "pg_dump failed for isohaccp_customer." }

$staffProc = Start-Process -FilePath "docker" `
  -ArgumentList @("exec", "isohaccp_staff_postgres", "pg_dump", "-U", "postgres", "-d", "isohaccp_staff", "--no-owner", "--clean", "--if-exists") `
  -RedirectStandardOutput $staffFile `
  -NoNewWindow -Wait -PassThru
if ($staffProc.ExitCode -ne 0) { throw "pg_dump failed for isohaccp_staff." }

foreach ($file in @($custFile, $staffFile)) {
  if ((Get-Item $file).Length -le 64) {
    throw "Backup file '$file' is unexpectedly empty."
  }
}

$manifestPath = Join-Path $targetDir "SHA256SUMS.txt"
$manifestLines = Get-FileHash -Algorithm SHA256 $custFile, $staffFile | ForEach-Object {
  "$($_.Hash.ToLower())  $(Split-Path -Leaf $_.Path)"
}
[System.IO.File]::WriteAllLines($manifestPath, $manifestLines, (New-Object System.Text.UTF8Encoding($false)))

foreach ($line in [System.IO.File]::ReadAllLines($manifestPath)) {
  if ($line -match '^([a-f0-9]{64})\s+(.+)$') {
    $expectedHash = $matches[1]
    $leafName = $matches[2]
    $actualHash = (Get-FileHash -Algorithm SHA256 (Join-Path $targetDir $leafName)).Hash.ToLower()
    if ($actualHash -ne $expectedHash) {
      throw "SHA-256 verification failed for backup artifact '$leafName'."
    }
  }
}

if ($RetentionDays -gt 0 -and (Test-Path $BackupRoot)) {
  $cutoff = (Get-Date).AddDays(-$RetentionDays)
  Get-ChildItem -Path $BackupRoot -Directory | Where-Object {
    $_.FullName -ne (Resolve-Path $targetDir).Path -and $_.LastWriteTime -lt $cutoff
  } | Remove-Item -Recurse -Force
}

Write-Host "Dual-DB backup verified (SHA-256 + retention ${RetentionDays}d): $targetDir"
