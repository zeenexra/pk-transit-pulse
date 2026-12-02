# Pakistan Transit Pulse: tested release pull for one IIS site only.
# Modes: Check (read-only), Deploy (staging, switch, rollback-on-failure), Rollback.
# Requires elevated Windows PowerShell. Does not restart IIS or change other sites.
[CmdletBinding()]
param([ValidateSet("Check","Deploy","Rollback")][string]$Mode = "Check")
$ErrorActionPreference = "Stop"
$siteName = "PakistanTransitPulse-PTP"
$stageName = "PakistanTransitPulse-Staging"
$stagePool = "PakistanTransitPulse-Staging"
$hostName = "ptp.shehersaaz.com.pk"
$base = "C:\Hosting\Websites\ptp.shehersaaz.com.pk"
$original = Join-Path $base "wwwroot"
$releaseDir = Join-Path $base "releases"
$control = "C:\Hosting\Deploy\PTP-CD"
$stateFile = Join-Path $control "deployment-state.json"
$repo = "zeenexra/pk-transit-pulse"
$api = "https://api.github.com/repos/$repo/releases/latest"
$headers = @{ "User-Agent"="PTP-IIS-release-manager"; "Accept"="application/vnd.github+json" }

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Administrator PowerShell required to manage the dedicated PTP IIS website."
}
Import-Module WebAdministration -ErrorAction Stop
$site = Get-Website -Name $siteName -ErrorAction Stop
if ($site.Name -ne $siteName -or -not $site.PhysicalPath.StartsWith($base + "\", [StringComparison]::OrdinalIgnoreCase)) {
    throw "Unexpected PTP IIS configuration; refusing to change it."
}

function Test-PtpHttp([string]$name,[int]$port,[string]$relative) {
    $url = "http://$($name):$port/$relative"
    $resolved = "$($name):$($port):127.0.0.1"
    $httpCode = & curl.exe --noproxy "*" -sS -L --max-time 15 --resolve $resolved -o NUL -w "%{http_code}" $url
    if ($LASTEXITCODE -ne 0 -or $httpCode -ne "200") {
        throw "HTTP smoke check failed: $url (HTTP $httpCode)"
    }
}

if ($Mode -eq "Rollback") {
    if (-not (Test-Path -LiteralPath $stateFile)) { throw "No rollback state exists." }
    $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
    $prior = [string]$state.previousPath
    if (-not $prior.StartsWith($base + "\", [StringComparison]::OrdinalIgnoreCase) -or
        -not (Test-Path (Join-Path $prior "index.html"))) {
        throw "Refusing unsafe rollback path."
    }
    $before = (Get-Website -Name $siteName).PhysicalPath
    Set-ItemProperty "IIS:\Sites\$siteName" -Name physicalPath -Value $prior
    try {
        Test-PtpHttp $hostName 80 ""
        Test-PtpHttp $hostName 80 "map.html"
    } catch {
        Set-ItemProperty "IIS:\Sites\$siteName" -Name physicalPath -Value $before
        throw
    }
    Write-Host "ROLLBACK COMPLETE: $prior" -ForegroundColor Green
    exit 0
}

try {
    $latest = Invoke-RestMethod -Uri $api -Headers $headers -TimeoutSec 25
} catch {
    throw "Cannot retrieve latest approved GitHub Release. Publish one through the approved workflow first. Details: $_"
}
$tag = [string]$latest.tag_name
if ($latest.draft -or $latest.prerelease -or $tag -cnotmatch '^ptp-r[0-9]{8}-[0-9]{6}-[a-f0-9]{8}$') {
    throw "Latest GitHub Release is not a recognized approved PTP release."
}
$archiveAsset = @($latest.assets | Where-Object { $_.name -eq "ptp-site.zip" })
$hashAsset = @($latest.assets | Where-Object { $_.name -eq "ptp-site.zip.sha256" })
if ($archiveAsset.Count -ne 1 -or $hashAsset.Count -ne 1) {
    throw "Approved release must have exactly one ZIP and one SHA256 asset."
}
$current = (Get-Website -Name $siteName).PhysicalPath
$next = Join-Path $releaseDir $tag
Write-Host "Approved release: $tag"
Write-Host "Current site root: $current"
if ($current -ieq $next) {
    Write-Host "Already running the latest approved release."
    exit 0
}
if ($Mode -eq "Check") {
    Write-Host "Release available. Run this script with -Mode Deploy to stage and publish."
    exit 0
}
if (Test-Path -LiteralPath $next) {
    throw "Release folder already exists but is not live. Investigate manually instead of overwriting: $next"
}
New-Item -ItemType Directory -Path $releaseDir, $control -Force | Out-Null
$download = Join-Path $env:TEMP ("ptp-cd-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $download -Force | Out-Null
try {
    $archive = Join-Path $download "ptp-site.zip"
    $hashFile = Join-Path $download "ptp-site.zip.sha256"
    Invoke-WebRequest -Uri $archiveAsset[0].browser_download_url -OutFile $archive -UseBasicParsing -TimeoutSec 90
    Invoke-WebRequest -Uri $hashAsset[0].browser_download_url -OutFile $hashFile -UseBasicParsing -TimeoutSec 30
    $expected = ([regex]::Match((Get-Content $hashFile -Raw),'(?i)\b[a-f0-9]{64}\b')).Value.ToUpperInvariant()
    $actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
    if (-not $expected -or $actual -ne $expected) { throw "Release checksum mismatch." }

    Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction Stop
    $zip = [System.IO.Compression.ZipFile]::OpenRead($archive)
    try {
        foreach ($item in $zip.Entries) {
            $path = $item.FullName.Replace("\","/")
            if ($path.StartsWith("/") -or $path -match '(^|/)\.\.(/|$)' -or
                $path -notmatch '^(index\.html|map\.html|[a-zA-Z0-9-]+\.json|assets/[a-zA-Z0-9_./-]+)$') {
                throw "Unsafe or unexpected entry in release ZIP: $path"
            }
        }
    } finally { $zip.Dispose() }

    New-Item -ItemType Directory -Path $next -Force | Out-Null
    Expand-Archive -LiteralPath $archive -DestinationPath $next -ErrorAction Stop
    foreach ($required in @("index.html","map.html","cities.json","lahore.json","assets\home.js","assets\home.css")) {
        if (-not (Test-Path (Join-Path $next $required))) {
            throw "Required release file missing: $required"
        }
    }

    $webconfig = Join-Path $original "web.config"
    if (-not (Test-Path $webconfig)) { throw "Original IIS web.config missing: $webconfig" }
    Copy-Item -LiteralPath $webconfig -Destination (Join-Path $next "web.config")
    # Create the staging pool before granting rights to its virtual Windows identity.
    if (-not (Test-Path "IIS:\AppPools\$stagePool")) {
        New-WebAppPool -Name $stagePool | Out-Null
        Set-ItemProperty "IIS:\AppPools\$stagePool" -Name managedRuntimeVersion -Value ""
    }
    foreach ($pool in @("PakistanTransitPulse-PTP", $stagePool)) {
        $acl = "IIS AppPool\$($pool):(OI)(CI)(RX)"
        & icacls.exe $next /grant $acl /T | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Failed to grant read rights to $pool." }
    }

    # New staging site is loopback-only; refuse to reuse someone else's binding.
    $staging = Get-Website -Name $stageName -ErrorAction SilentlyContinue
    if (-not $staging) {
        $collision = @(Get-WebBinding | Where-Object { $_.bindingInformation -like "*:18085:*" })
        if ($collision.Count -gt 0) { throw "Staging port 18085 is in use; refusing to touch it." }
        New-Website -Name $stageName -IPAddress "127.0.0.1" -Port 18085 -HostHeader "ptp-staging.local" -PhysicalPath $next -ApplicationPool $stagePool | Out-Null
    } else {
        $bindings = @(Get-WebBinding -Name $stageName)
        if ($bindings.Count -ne 1 -or $bindings[0].bindingInformation -ne "127.0.0.1:18085:ptp-staging.local" -or
            -not $staging.PhysicalPath.StartsWith($base + "\", [StringComparison]::OrdinalIgnoreCase)) {
            throw "Unexpected staging IIS configuration; refusing to modify."
        }
        Set-ItemProperty "IIS:\Sites\$stageName" -Name physicalPath -Value $next
    }
    foreach ($path in @("","map.html","cities.json","assets/home.css","assets/home.js")) {
        Test-PtpHttp "ptp-staging.local" 18085 $path
    }
    Write-Host "Local staging checks passed; switching only $siteName." -ForegroundColor Cyan

    $previous = (Get-Website -Name $siteName).PhysicalPath
    Set-ItemProperty "IIS:\Sites\$siteName" -Name physicalPath -Value $next
    try {
        foreach ($path in @("","map.html","cities.json","assets/home.js")) {
            Test-PtpHttp $hostName 80 $path
        }
    } catch {
        Set-ItemProperty "IIS:\Sites\$siteName" -Name physicalPath -Value $previous
        Write-Warning "Health checks failed. Restored the previous PTP root."
        throw
    }
    @{ previousPath=$previous; activePath=$next; release=$tag; deployedAt=(Get-Date).ToString("o") } |
        ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding UTF8
    Write-Host "DEPLOYED SUCCESSFULLY: $tag" -ForegroundColor Green
    Write-Host "Previous version retained for rollback: $previous"
} finally {
    Remove-Item -LiteralPath $download -Recurse -Force -ErrorAction SilentlyContinue
}
