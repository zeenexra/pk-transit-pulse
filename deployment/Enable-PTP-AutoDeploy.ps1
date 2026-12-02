# OPTIONAL: enable unattended deployment of approved GitHub Releases.
# Do not run until production environment reviewers and first manual deployment/rollback are verified.
[CmdletBinding()]
param([switch]$Enable)
$ErrorActionPreference = 'Stop'
if (-not $Enable) {
    throw 'No task created. Review this script and rerun with -Enable to opt in.'
}
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run as Administrator.'
}
Import-Module WebAdministration -ErrorAction Stop
$site = Get-Website -Name 'PakistanTransitPulse-PTP' -ErrorAction Stop
if (-not $site.PhysicalPath.StartsWith('C:\Hosting\Websites\ptp.shehersaaz.com.pk\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Unexpected production site root. Aborting.'
}
$folder = 'C:\Hosting\Deploy\PTP-CD'
$updater = Join-Path $folder 'Update-PTP-IIS.ps1'
if (-not (Test-Path $updater -PathType Leaf)) {
    throw "Updater script is missing: $updater"
}
# Restrict the scheduled privileged script and its state to Windows Administrators and SYSTEM.
& icacls.exe $folder /inheritance:r | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to remove inherited folder permissions.' }
& icacls.exe $folder /grant:r '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' /T | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Failed to restrict deployment-folder permissions.' }

$taskName = 'PTP-Approved-Release-Poller'
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    throw 'Deployment polling task already exists; refusing to overwrite it.'
}
$exe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$args = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $updater + '" -Mode Deploy'
$action = New-ScheduledTaskAction -Execute $exe -Argument $args
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Days 3650)
$user = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 8) -MultipleInstances IgnoreNew -StartWhenAvailable
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $user -Settings $settings -Description 'PTP only: check approved GitHub release every 15 minutes, validate staging, and switch IIS release with rollback' | Out-Null
Write-Host "Enabled: $taskName" -ForegroundColor Green
Write-Host 'To pause: Disable-ScheduledTask -TaskName PTP-Approved-Release-Poller'
