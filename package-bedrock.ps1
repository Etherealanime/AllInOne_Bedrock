#requires -Version 5.1
<#
.SYNOPSIS
    Packages SoloLeveling_BP and SoloLeveling_RP into .mcpack / .mcaddon
    bundles for Bedrock import (incl. Android/Infinix Hot 20 5G).

.DESCRIPTION
    Builds:
      * SoloLeveling_BP.mcpack   (manifest type: data + script)
      * SoloLeveling_RP.mcpack   (manifest type: resources)
      * SoloLeveling_Addon.mcaddon (zip containing both .mcpack files)

    Each .mcpack is a ZIP of the pack contents (manifest.json at root).
    No raw Pinterest/anime image bytes are included; only pack assets.

.PARAMETER OutputDir
    Directory to write .mcpack/.mcaddon files (default: ./release).

.EXAMPLE
    ./package-bedrock.ps1 -OutputDir ./release
#>
[CmdletBinding()]
param(
    [string]$OutputDir = "release"
)

$ErrorActionPreference = 'Stop'
$root = Get-Location

function Test-PackHealth {
    param([string]$PackDir)
    $manifestPath = Join-Path $PackDir "manifest.json"
    if (-not (Test-Path $manifestPath)) {
        Write-Error "manifest.json missing in $PackDir"
        return $false
    }
    $manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json -ErrorAction Stop
    $errors = @()

    if (-not $manifest.header) { $errors += "missing header" }
    else {
        if (-not $manifest.header.uuid) { $errors += "header.uuid missing" }
        if (-not $manifest.header.version) { $errors += "header.version missing" }
    }

    if (-not $manifest.modules -or $manifest.modules.Count -eq 0) {
        $errors += "modules empty or missing"
    }

    $packName = Split-Path $PackDir -Leaf
    if ($packName -eq "SoloLeveling_BP") {
        $depFound = $false
        foreach ($dep in $manifest.dependencies) {
            if ($dep.uuid -eq "6fd761ac-6821-4c57-a661-80cb162c8f6a") {
                $depFound = $true
                break
            }
        }
        if (-not $depFound) { $errors += "BP missing dependency on RP UUID" }
    }

    if ($errors.Count -gt 0) {
        Write-Warning "Pack $PackDir health errors: $($errors -join ', ')"
        return $false
    }
    Write-Host "[ok] $PackDir manifest valid (uuid=$($manifest.header.uuid), version=$($manifest.header.version -join '.'), modules=$($manifest.modules.Count))"
    return $true
}

function New-McPack {
    param([string]$PackDir, [string]$OutputFile)
    $packName = Split-Path $PackDir -Leaf
    Write-Host "=== Packaging $packName ==="

    if (-not (Test-PackHealth -PackDir $PackDir)) {
        Write-Error "Pack health check failed for $PackDir; aborting mcpack."
    }

    $outputDir = Resolve-Path $OutputDir -ErrorAction SilentlyContinue
    if (-not $outputDir) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
        $outputDir = Resolve-Path $OutputDir
    }

    $zipPath = Join-Path $outputDir ($OutputFile -replace "\.mcpack$", ".zip")
    $mcpackPath = Join-Path $outputDir $OutputFile
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    if (Test-Path $mcpackPath) { Remove-Item $mcpackPath -Force }

    $packDirAbs = (Resolve-Path $PackDir).Path
    $files = Get-ChildItem -Path $packDirAbs -Recurse -File
    $filtered = @()
    foreach ($f in $files) {
        $keep = $true
        if ($f.FullName -like "*__pycache__*") { $keep = $false }
        if ($f.Extension -eq ".pyc") { $keep = $false }
        if ($keep) { $filtered += $f.FullName }
    }
    if ($filtered.Count -eq 0) {
        Write-Error "No files to package in $PackDir"
    }
    Compress-Archive -Path $filtered -DestinationPath $zipPath -Force
    Rename-Item -Path $zipPath -NewName $mcpackPath -Force

    $size = (Get-Item $mcpackPath).Length
    Write-Host "[ok] Created $mcpackPath ($size bytes)"
    return $mcpackPath
}

function New-McAddon {
    param([string]$BpMcPack, [string]$RpMcPack, [string]$OutputFile)
    Write-Host "=== Packaging .mcaddon ==="

    $outputDir = Resolve-Path $OutputDir -ErrorAction SilentlyContinue
    if (-not $outputDir) {
        New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
        $outputDir = Resolve-Path $OutputDir
    }

    $zipPath = Join-Path $outputDir ($OutputFile -replace "\.mcaddon$", ".zip")
    $mcaddonPath = Join-Path $outputDir $OutputFile
    if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
    if (Test-Path $mcaddonPath) { Remove-Item $mcaddonPath -Force }

    Compress-Archive -Path $BpMcPack, $RpMcPack -DestinationPath $zipPath -Force
    Rename-Item -Path $zipPath -NewName $mcaddonPath -Force

    $size = (Get-Item $mcaddonPath).Length
    Write-Host "[ok] Created $mcaddonPath ($size bytes)"
    return $mcaddonPath
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
$bpDir = Join-Path $root "SoloLeveling_BP"
$rpDir = Join-Path $root "SoloLeveling_RP"

if (-not (Test-Path $bpDir)) { Write-Error "SoloLeveling_BP not found at $bpDir"; exit 1 }
if (-not (Test-Path $rpDir)) { Write-Error "SoloLeveling_RP not found at $rpDir"; exit 1 }

$bpMcPack = New-McPack -PackDir $bpDir -OutputFile "SoloLeveling_BP.mcpack"
$rpMcPack = New-McPack -PackDir $rpDir -OutputFile "SoloLeveling_RP.mcpack"
$mcaddon  = New-McAddon -BpMcPack $bpMcPack -RpMcPack $rpMcPack -OutputFile "SoloLeveling_Addon.mcaddon"

Write-Host ""
Write-Host "=== Packaging complete ==="
Write-Host "  $bpMcPack"
Write-Host "  $rpMcPack"
Write-Host "  $mcaddon"
Write-Host ""
Write-Host "Content Log verification (Android/Infinix Hot 20 5G):"
Write-Host "  1. Install SoloLeveling_Addon.mcaddon on device."
Write-Host "  2. Activate both packs in world settings (BP depends on RP)."
Write-Host "  3. Settings → Profile → Content Log: confirm 0 script errors."
Write-Host "  4. Run Bedrock-only test commands (see HANDOFF_NOTES.md):"
Write-Host "     /scriptevent sl:gate_status, sl:phase_transition sl:baran,"
Write-Host "     /scriptevent sl:cap 6 + sl:arise x7, /scriptevent sl:dungeon monarch,"
Write-Host "     /give @s sl:broken_hunter_dagger, /summon sl:baran."
Write-Host "  5. No F3, /data get, /tellraw, /functions loot_tables:list."
