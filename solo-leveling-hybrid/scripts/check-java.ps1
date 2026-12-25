#requires -Version 5.1
<#
.SYNOPSIS
    Compile-check the Fabric 1.20.2 Java scaffold against Yarn/Fabric/Mixin
    compile stubs, then run the JNI smoke test against the Rust release DLL.

.DESCRIPTION
    The stubs in java-fabric/compile-stubs mirror the Yarn 1.20.2 + Fabric API
    0.91.6 signatures used by the Java sources. They exist only so this repo
    can be checked without a Gradle/Loom download; a real build uses build.gradle
    and the official Minecraft/Yarn/Fabric artifacts.

    Prerequisites:
      * JDK 17+ (JDK 21 tested). Pass -JdkHome or set JAVA_HOME.
      * cargo build --release --manifest-path solo-leveling-hybrid/rust/Cargo.toml
        (the smoke test loads rust/target/release/solo_leveling_core.dll).
#>
[CmdletBinding()]
param(
    [string]$JdkHome = $env:JAVA_HOME,
    [switch]$SkipSmoke
)

$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$hybrid = Split-Path -Parent $here
$javaRoot = Join-Path $hybrid 'java-fabric'
$mainSrc = Join-Path $javaRoot 'src/main/java'
$testSrc = Join-Path $javaRoot 'src/test/java'
$stubsSrc = Join-Path $javaRoot 'compile-stubs'
$build = Join-Path $javaRoot 'build/stub-check'
$mainOut = Join-Path $build 'main'
$testOut = Join-Path $build 'test'
$rustRelease = Join-Path $hybrid 'rust/target/release'

function Find-JdkTool {
    param([string]$Tool)
    if ($JdkHome) {
        $candidate = Join-Path (Join-Path $JdkHome 'bin') $Tool
        if (Test-Path $candidate) { return $candidate }
    }
    # Known JDK 21 used while authoring; harmless if absent.
    $fallback = Join-Path $env:LOCALAPPDATA "Programs/Microsoft/jdk-21.0.13.103-hotspot/bin/$Tool"
    if (Test-Path $fallback) { return $fallback }
    $cmd = Get-Command $Tool -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    return $null
}

$javac = Find-JdkTool 'javac.exe'
if (-not $javac) { $javac = Find-JdkTool 'javac' }
$java = Find-JdkTool 'java.exe'
if (-not $java) { $java = Find-JdkTool 'java' }
if (-not $javac) {
    Write-Error "javac not found. Set JAVA_HOME or pass -JdkHome <jdk>."
    exit 2
}

if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Path $mainOut -Force | Out-Null
New-Item -ItemType Directory -Path $testOut -Force | Out-Null

Write-Host "[check-java] javac: $javac"
$mainSources = @(
    Get-ChildItem -Path $mainSrc -Recurse -File -Filter '*.java' | ForEach-Object { $_.FullName }
    Get-ChildItem -Path $stubsSrc -Recurse -File -Filter '*.java' | ForEach-Object { $_.FullName }
)
Write-Host "[check-java] compiling $($mainSources.Count) main + stub sources (--release 17)"
& $javac --release 17 -encoding UTF-8 -Xlint:all,-serial -d $mainOut @mainSources
if ($LASTEXITCODE -ne 0) {
    Write-Host "[check-java] FAILED: main compilation errors"
    exit 1
}

$testSources = @(
    Get-ChildItem -Path $testSrc -Recurse -File -Filter '*.java' | ForEach-Object { $_.FullName }
)
Write-Host "[check-java] compiling $($testSources.Count) test sources"
& $javac --release 17 -encoding UTF-8 -cp $mainOut -d $testOut @testSources
if ($LASTEXITCODE -ne 0) {
    Write-Host "[check-java] FAILED: test compilation errors"
    exit 1
}
Write-Host "[check-java] Java compile OK ($($mainSources.Count) main+stub, $($testSources.Count) test files)"

if ($SkipSmoke) {
    Write-Host "[check-java] -SkipSmoke set; skipping JNI smoke test"
    exit 0
}

$isWindows = ($env:OS -eq 'Windows_NT')
$libName = if ($isWindows) {
    'solo_leveling_core.dll'
} elseif ($IsMacOS) {
    'libsolo_leveling_core.dylib'
} else {
    'libsolo_leveling_core.so'
}
$libPath = Join-Path $rustRelease $libName
if (-not (Test-Path $libPath)) {
    Write-Host "[check-java] FAILED: native library not found at $libPath"
    Write-Host "             Build it first: cargo build --release --manifest-path `"$hybrid/rust/Cargo.toml`""
    exit 3
}

$classpath = "$mainOut$([IO.Path]::PathSeparator)$testOut"
Write-Host "[check-java] running NativeBridgeSmokeTest with -Djava.library.path=$rustRelease"
& $java "-Djava.library.path=$rustRelease" -cp $classpath com.sololeveling.hybrid.nativebridge.NativeBridgeSmokeTest
if ($LASTEXITCODE -ne 0) {
    Write-Host "[check-java] FAILED: JNI smoke test exited with $LASTEXITCODE"
    exit 1
}
Write-Host "[check-java] OK"
exit 0
