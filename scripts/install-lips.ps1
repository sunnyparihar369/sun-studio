# Reinstall the optional offline speech analyzer if local build outputs are cleared.
$ErrorActionPreference = 'Stop'
$tools = Join-Path (Split-Path -Parent $PSScriptRoot) 'out/tooling'
$version = '1.14.0'
$folder = "Rhubarb-Lip-Sync-$version-Windows"
$exe = Join-Path $tools "$folder/rhubarb.exe"
if (Test-Path -LiteralPath $exe) {
    & $exe --version
    return
}
New-Item -Path $tools -ItemType Directory -Force | Out-Null
$zip = Join-Path $tools "rhubarb-$version.zip"
if (-not (Test-Path -LiteralPath $zip)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v$version/$folder.zip" -OutFile $zip
}
$expected = '62FA416A8D5E382A3828EE4BEF358CE520D0B4CABDEAEA75A7AC266D098D1FE3'
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected) {
    throw "Unexpected Rhubarb archive checksum. Inspect $zip before continuing."
}
Expand-Archive -LiteralPath $zip -DestinationPath $tools
& $exe --version
