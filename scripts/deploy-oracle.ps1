param(
  [switch]$Playtest,
  [string]$Server = 'tracker-oracle-bastion',
  [string]$Domain = 'tracker.130-61-72-172.sslip.io',
  [string]$IdentityFile = $(if ($env:TRACKER_SSH_KEY) { $env:TRACKER_SSH_KEY } else { Join-Path $env:USERPROFILE '.ssh\tracker-oracle-2026-11' })
)
$ErrorActionPreference = 'Stop'
if ($Playtest -and -not $PSBoundParameters.ContainsKey('Domain')) { $Domain = 'play.130-61-72-172.sslip.io' }
if ($Playtest -and $Domain -eq 'tracker.130-61-72-172.sslip.io') { throw 'Use a dedicated playtest hostname.' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$prefix = if ($Playtest) { 'habit-cash-playtest-' } else { 'habit-cash-' }
$releaseId = $prefix + (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss') + '-' + (git -C $root rev-parse --short HEAD).Trim()
if ($releaseId -notmatch '^[a-zA-Z0-9._-]+$' -or $Domain -notmatch '^[a-z0-9][a-z0-9.-]+[a-z0-9]$') { throw 'Invalid release ID or domain.' }
if (-not (Test-Path -LiteralPath $IdentityFile)) { throw "SSH key not found: $IdentityFile" }
$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
$scp = (Get-Command scp.exe -ErrorAction Stop).Source
$tar = (Get-Command tar.exe -ErrorAction Stop).Source
$common = @('-i', $IdentityFile, '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10')
& $ssh @common "ubuntu@$Server" 'sudo -n true'
if ($LASTEXITCODE -ne 0) { throw 'Oracle SSH or sudo check failed. Open the Bastion tunnel and check docs/OPERATIONS.md.' }
$stage = Join-Path $root ".server-build\$releaseId"
$archive = "$stage.tar.gz"
$remoteArchive = "/tmp/$releaseId.tar.gz"
$oldApiUrl = $env:EXPO_PUBLIC_COMPETITIVE_API_URL
$oldTrackerRelease = $env:EXPO_PUBLIC_TRACKER_RELEASE
$oldPlaytest = $env:EXPO_PUBLIC_PLAYTEST
$pushed = $false
try {
  Push-Location $root
  $pushed = $true
  npm.cmd run lint
  if ($LASTEXITCODE -ne 0) { throw 'Lint failed.' }
  npm.cmd run typecheck
  if ($LASTEXITCODE -ne 0) { throw 'Typecheck failed.' }
  npm.cmd test
  if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
  npm.cmd run server:build
  if ($LASTEXITCODE -ne 0) { throw 'Server compilation failed.' }
  $env:EXPO_PUBLIC_COMPETITIVE_API_URL = "https://$Domain/api"
  $env:EXPO_PUBLIC_TRACKER_RELEASE = $releaseId
  $env:EXPO_PUBLIC_PLAYTEST = if ($Playtest) { '1' } else { '0' }
  npx.cmd expo export --platform web --output-dir (Join-Path $stage 'web')
  if ($LASTEXITCODE -ne 0) { throw 'Production web export failed.' }
  @{ release = $releaseId; commit = (git -C $root rev-parse HEAD).Trim() } |
    ConvertTo-Json -Compress | Set-Content -Encoding utf8 (Join-Path $stage 'web\oracle-release.json')
  New-Item -ItemType Directory -Force (Join-Path $stage 'app\server'),(Join-Path $stage 'app\src'),(Join-Path $stage 'web'),(Join-Path $stage 'deploy') | Out-Null
  Copy-Item (Join-Path $root '.server-build\server\*') (Join-Path $stage 'app\server') -Recurse -Force
  Copy-Item (Join-Path $root '.server-build\src\*') (Join-Path $stage 'app\src') -Recurse -Force
  npm.cmd run server:bundle-push -- "--outfile=$(Join-Path $stage 'app\node_modules\web-push\index.js')"
  if ($LASTEXITCODE -ne 0) { throw 'Push dependency bundling failed.' }
  Copy-Item (Join-Path $root 'server\deploy\*') (Join-Path $stage 'deploy') -Recurse -Force
  & $tar -czf $archive -C $stage .
  if ($LASTEXITCODE -ne 0) { throw 'Release archive creation failed.' }
  & $scp @common $archive "ubuntu@${Server}:$remoteArchive"
  if ($LASTEXITCODE -ne 0) { throw 'Could not upload the release. Check SSH access and known_hosts.' }
  $releasePath = if ($Playtest) { "/opt/tracker-playtest/releases/$releaseId" } else { "/opt/tracker/releases/$releaseId" }
  $installer = if ($Playtest) { 'install-playtest.sh' } else { 'install-ubuntu.sh' }
  $remote = "sudo install -d -m 755 $releasePath && sudo tar -xzf $remoteArchive -C $releasePath && sudo bash $releasePath/deploy/$installer $Domain $releaseId && rm -f $remoteArchive"
  & $ssh @common "ubuntu@$Server" $remote
  if ($LASTEXITCODE -ne 0) { throw 'Oracle deployment failed. The server installer restores the previous release if the health check fails.' }
  $health = Invoke-RestMethod -Uri "https://$Domain/api/healthz" -TimeoutSec 20
  if ($health.status -ne 'ok') { throw 'The public API health check did not pass.' }
  Write-Output "Deployed Habit Cash release $releaseId to https://$Domain"
}
finally {
  if ($pushed) { Pop-Location }
  if ($null -eq $oldTrackerRelease) { Remove-Item Env:EXPO_PUBLIC_TRACKER_RELEASE -ErrorAction SilentlyContinue }
  else { $env:EXPO_PUBLIC_TRACKER_RELEASE = $oldTrackerRelease }
  if ($null -eq $oldApiUrl) { Remove-Item Env:EXPO_PUBLIC_COMPETITIVE_API_URL -ErrorAction SilentlyContinue }
  else { $env:EXPO_PUBLIC_COMPETITIVE_API_URL = $oldApiUrl }
  if ($null -eq $oldPlaytest) { Remove-Item Env:EXPO_PUBLIC_PLAYTEST -ErrorAction SilentlyContinue }
  else { $env:EXPO_PUBLIC_PLAYTEST = $oldPlaytest }
}
