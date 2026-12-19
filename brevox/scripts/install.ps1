# Brevox one-line installer for Windows (PowerShell 5.1+ / 7+).
# Usage:
#   irm https://raw.githubusercontent.com/krishujeniya/brevox/main/brevox/scripts/install.ps1 | iex
#
# Optional env vars:
#   $env:BREVOX_VERSION = "v0.1.0"  # Install a specific release tag
#   $env:BREVOX_SILENT  = "1"       # Silent install (/S) instead of passive (/P)
#   $env:BREVOX_DRY_RUN = "1"       # Print resolved URLs without downloading

& {
    $ErrorActionPreference = "Stop"
    Set-StrictMode -Version Latest
    $ProgressPreference = "SilentlyContinue"

    $Repo = "krishujeniya/brevox"
    $ApiLatest = "https://api.github.com/repos/$Repo/releases/latest"

    function Say([string]$Message) {
        Write-Host "brevox-install: $Message"
    }

    function Fail([string]$Message) {
        throw "brevox-install: error: $Message"
    }

    # Ensure TLS 1.2 for Windows PowerShell 5.1 (avoid silent catch).
    if ($PSVersionTable.PSVersion.Major -lt 6) {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    }

    if (-not [Environment]::Is64BitOperatingSystem) {
        Fail "Only 64-bit Windows is supported."
    }

    $VersionRegex = '^v[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9]+)*\z'
    $Version = if ($env:BREVOX_VERSION) { $env:BREVOX_VERSION.Trim() } else { "" }
    $DryRun = $env:BREVOX_DRY_RUN -eq "1"
    $Silent = $env:BREVOX_SILENT -eq "1"

    if ($Version) {
        if ($Version -notmatch $VersionRegex) {
            Fail "Invalid version tag '$Version' (expected e.g. v0.1.0)."
        }
    } elseif ($DryRun) {
        $Version = "latest"
    } else {
        Say "Resolving latest Brevox release..."
        $release = Invoke-RestMethod -Uri $ApiLatest -TimeoutSec 30 -Headers @{ "User-Agent" = "brevox-installer" }
        $tagProp = $release.PSObject.Properties["tag_name"]
        $Version = if ($tagProp -and $tagProp.Value) { [string]$tagProp.Value } else { "" }
        $Version = $Version.Trim()
        if (-not $Version -or $Version -notmatch $VersionRegex) {
            Fail "Could not determine a valid latest release tag from GitHub."
        }
    }

    if ($DryRun) {
        Say "Dry run:"
        Say "  repo:    $Repo"
        Say "  version: $Version"
        Say "  arch:    x64 (NSIS installer)"
        if ($Version -eq "latest") {
            Say "  sums:    https://github.com/$Repo/releases/latest/download/SHA256SUMS.txt"
        } else {
            Say "  sums:    https://github.com/$Repo/releases/download/$Version/SHA256SUMS.txt"
        }
        return
    }

    $ReleaseBase = "https://github.com/$Repo/releases/download/$Version"
    $TmpDir = Join-Path ([IO.Path]::GetTempPath()) ("brevox-install-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null

    try {
        $SumsPath = Join-Path $TmpDir "SHA256SUMS.txt"
        Say "Fetching checksums for Brevox $Version..."
        Invoke-WebRequest -Uri "$ReleaseBase/SHA256SUMS.txt" -OutFile $SumsPath -TimeoutSec 30 -MaximumRedirection 5 -UseBasicParsing

        $Lines = Get-Content -Path $SumsPath -Encoding UTF8
        $MatchesList = @()
        foreach ($Line in $Lines) {
            if ($Line -match '^([0-9a-fA-F]{64})\s+\*?(?:\./)?([A-Za-z0-9._-]+_x64-setup\.exe)\z') {
                $Candidate = $Matches[2]
                if ($Candidate -like "-*" -or $Candidate -like "*..*") {
                    continue
                }
                $MatchesList += [PSCustomObject]@{
                    Hash = $Matches[1].ToLowerInvariant()
                    Name = $Candidate
                }
            }
        }
        if ($MatchesList.Count -ne 1) {
            Fail "Expected exactly one Windows x64 NSIS installer (*_x64-setup.exe) in SHA256SUMS.txt for $Version (found $($MatchesList.Count))."
        }
        $Expected = $MatchesList[0].Hash
        $AssetName = $MatchesList[0].Name

        $AssetPath = [IO.Path]::GetFullPath((Join-Path $TmpDir $AssetName))
        $TmpPrefix = [IO.Path]::GetFullPath($TmpDir) + [IO.Path]::DirectorySeparatorChar
        if (-not $AssetPath.StartsWith($TmpPrefix, [StringComparison]::OrdinalIgnoreCase)) {
            Fail "Unsafe asset path resolved for '$AssetName'."
        }

        Say "Downloading $AssetName..."
        Invoke-WebRequest -Uri "$ReleaseBase/$AssetName" -OutFile $AssetPath -TimeoutSec 300 -MaximumRedirection 5 -UseBasicParsing

        $Actual = (Get-FileHash -Path $AssetPath -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($Actual -ne $Expected) {
            Fail "SHA-256 mismatch for $AssetName (expected $Expected, got $Actual)."
        }
        Say "Verified SHA-256 checksum for $AssetName."

        $ArgsList = if ($Silent) { @("/S") } else { @("/P") }
        Say "Running installer ($($ArgsList -join ' '))..."
        $Proc = Start-Process -FilePath $AssetPath -ArgumentList $ArgsList -Wait -PassThru
        if ($Proc.ExitCode -ne 0) {
            Fail "Installer exited with code $($Proc.ExitCode)."
        }

        Say "Done! Launch Brevox from the Start Menu."
        Say "Note: if Windows SmartScreen warns about an unsigned publisher, choose 'More info' -> 'Run anyway'."
    } finally {
        if (Test-Path $TmpDir) {
            Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}
