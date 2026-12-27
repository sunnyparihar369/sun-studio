# Project-local, pinned sound and picture review tools. Requires uv, git, FFmpeg and ffprobe.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    foreach ($tool in @('git','uv','ffmpeg','ffprobe')) { Get-Command $tool | Out-Null }
    function Install-StudioSource([string]$Name,[string]$Url,[string]$Revision) {
        $target = Join-Path '.studio-tools' $Name
        if (!(Test-Path -LiteralPath $target)) {
            git init $target
            if ($LASTEXITCODE) { throw "Cannot initialize $Name" }
            git -C $target fetch --depth 1 $Url $Revision
            if ($LASTEXITCODE) { throw "Cannot download $Name" }
            git -C $target checkout --detach FETCH_HEAD
            if ($LASTEXITCODE) { throw "Cannot check out $Name" }
        }
        $actual = git -C $target rev-parse HEAD
        if ($actual -ne $Revision) { throw "$Name differs from the pinned version. Preserving existing files." }
    }
    Install-StudioSource 'earshot' 'https://github.com/Leonxlnx/earshot' '613c86743cc912c1dbbbf7a8c54ac472184b5b05'
    Install-StudioSource 'claude-video' 'https://github.com/bradautomates/claude-video' '03ceb42f7fa2c4439aca01752118044baabffb8f'
    $python = '.studio-tools/venv/Scripts/python.exe'
    if (!(Test-Path $python)) {
        uv venv .studio-tools/venv --python 3.12
        if ($LASTEXITCODE) { throw 'Cannot set up Python 3.12' }
    }
    uv pip install --python $python './.studio-tools/earshot[measure]' Pillow yt-dlp
    if ($LASTEXITCODE) { throw 'Dependency installation failed' }
    & $python -u scripts/sound_bank.py
    if ($LASTEXITCODE) { throw 'Sound bank build failed' }
    Write-Output 'Ready. Restart Sunny Studio to load the new sound bank.'
} finally {
    Pop-Location
}
