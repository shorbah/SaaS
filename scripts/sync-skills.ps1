# PowerShell script to synchronize Master Foundation v7.0.0 skills across local & global paths
# - Full mirror sync (with stale cleanup) for master-foundation ONLY.
# - Copy-only sync for frontend-design (never deletes unrelated global skill files).

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path "$PSScriptRoot\..").Path
$mfSourceDir = Join-Path $repoRoot ".agents\skills\master-foundation"
$mfLocalDistDir = Join-Path $repoRoot "skills\master-foundation"
$fdSourceDir = Join-Path $repoRoot "skills\frontend-design"

$mfTargets = @(
    $mfLocalDistDir,
    "$env:USERPROFILE\.gemini\config\skills\master-foundation",
    "$env:USERPROFILE\.agents\skills\master-foundation",
    "$env:USERPROFILE\.claude\skills\master-foundation"
)

$fdTargets = @(
    "$env:USERPROFILE\.gemini\config\skills\frontend-design",
    "$env:USERPROFILE\.agents\skills\frontend-design",
    "$env:USERPROFILE\.claude\skills\frontend-design"
)

Write-Host "=== Syncing master-foundation skill (mirror) ===" -ForegroundColor Cyan
Write-Host "Source: $mfSourceDir"

if (-not (Test-Path $mfSourceDir)) {
    Write-Error "Source master-foundation directory not found: $mfSourceDir"
    exit 1
}

$sourceFiles = Get-ChildItem -Path $mfSourceDir -Recurse -File
$sourceRelPaths = @($sourceFiles | ForEach-Object {
    $_.FullName.Substring($mfSourceDir.Length).TrimStart('\', '/')
})

foreach ($target in $mfTargets) {
    $parent = Split-Path $target -Parent
    if (-not (Test-Path $parent)) {
        continue
    }

    Write-Host "`nTarget: $target" -ForegroundColor Yellow
    if (-not (Test-Path $target)) {
        New-Item -ItemType Directory -Path $target -Force | Out-Null
    }

    foreach ($file in $sourceFiles) {
        $relPath = $file.FullName.Substring($mfSourceDir.Length).TrimStart('\', '/')
        $destFile = Join-Path $target $relPath
        $destDir = Split-Path $destFile -Parent
        if (-not (Test-Path $destDir)) {
            New-Item -ItemType Directory -Path $destDir -Force | Out-Null
        }
        Copy-Item -Path $file.FullName -Destination $destFile -Force
    }
    Write-Host "  -> Synced $($sourceFiles.Count) files." -ForegroundColor Green

    $targetFiles = Get-ChildItem -Path $target -Recurse -File
    foreach ($tf in $targetFiles) {
        $rel = $tf.FullName.Substring($target.Length).TrimStart('\', '/')
        if ($sourceRelPaths -notcontains $rel) {
            Write-Host "  [CLEANUP] Removing stale file: $rel" -ForegroundColor Red
            Remove-Item -Path $tf.FullName -Force
        }
    }
}

if (Test-Path $fdSourceDir) {
    Write-Host "`n=== Syncing frontend-design skill (copy-only) ===" -ForegroundColor Cyan
    $fdFiles = Get-ChildItem -Path $fdSourceDir -Recurse -File
    foreach ($target in $fdTargets) {
        $parent = Split-Path $target -Parent
        if (-not (Test-Path $parent)) {
            continue
        }
        Write-Host "`nTarget (copy-only): $target" -ForegroundColor Yellow
        if (-not (Test-Path $target)) {
            New-Item -ItemType Directory -Path $target -Force | Out-Null
        }
        foreach ($file in $fdFiles) {
            $relPath = $file.FullName.Substring($fdSourceDir.Length).TrimStart('\', '/')
            $destFile = Join-Path $target $relPath
            $destDir = Split-Path $destFile -Parent
            if (-not (Test-Path $destDir)) {
                New-Item -ItemType Directory -Path $destDir -Force | Out-Null
            }
            Copy-Item -Path $file.FullName -Destination $destFile -Force
        }
        Write-Host "  -> Copied $($fdFiles.Count) file(s) without removing existing global files." -ForegroundColor Green
    }
}

Write-Host "`n=== Sync completed successfully! ===" -ForegroundColor Cyan
