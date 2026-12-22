param([string]$Jdk,[string]$Sdk)
$ErrorActionPreference = 'Stop'
$studio = 'D:/Program Files/Android/Android Studio/jbr'
if (!$Jdk -and (Test-Path "$studio/bin/java.exe")) { $Jdk = $studio }
if ($Jdk) { $env:JAVA_HOME = $Jdk }
if ($Sdk) { $env:ANDROID_HOME = $Sdk }
Push-Location (Split-Path $PSScriptRoot)
try {
    & ./gradlew.bat :app:assembleDebug
    if ($LASTEXITCODE -ne 0) { throw "Gradle failed ($LASTEXITCODE)" }
    New-Item -ItemType Directory -Path output -Force | Out-Null
    Copy-Item -LiteralPath app/build/outputs/apk/debug/app-debug.apk -Destination output/MoveMate-debug.apk
    Get-FileHash output/MoveMate-debug.apk
} finally {
    Pop-Location
}
