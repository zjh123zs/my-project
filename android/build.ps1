param([string]$Jdk,[string]$Sdk,[ValidateSet('ordinary','study')][string]$Edition='ordinary')
$ErrorActionPreference = 'Stop'
$studio = 'D:/Program Files/Android/Android Studio/jbr'
if (!$Jdk -and (Test-Path "$studio/bin/java.exe")) { $Jdk = $studio }
if ($Jdk) { $env:JAVA_HOME = $Jdk }
if ($Sdk) { $env:ANDROID_HOME = $Sdk }
Push-Location (Split-Path $PSScriptRoot)
try {
    & ./gradlew.bat :app:assembleDebug "-PmovemateEdition=$Edition"
    if ($LASTEXITCODE -ne 0) { throw "Gradle failed ($LASTEXITCODE)" }
    New-Item -ItemType Directory -Path output -Force | Out-Null
    $dir = 'app/build/outputs/apk/debug'
    $metadata = Get-Content -Raw -LiteralPath "$dir/output-metadata.json" | ConvertFrom-Json
    $apk = $metadata.elements[0]
    if ($metadata.elements.Count -ne 1 -or $apk.versionName -notmatch '^\d+(\.\d+)+$') {
        throw 'Expected a single debug APK with a numeric version name.'
    }
    $expectedId = if ($Edition -eq 'study') { 'cn.movemate.course.test' } else { 'cn.movemate.course' }
    if ($metadata.applicationId -ne $expectedId) { throw "Unexpected package: $($metadata.applicationId)" }
    $target = "output/MoveMate-$($apk.versionName)-$Edition-debug.apk"
    Copy-Item -LiteralPath (Join-Path $dir $apk.outputFile) -Destination $target
    Get-FileHash -LiteralPath $target
} finally {
    Pop-Location
}
