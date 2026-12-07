<#
Download the Evergrow model files from Hugging Face onto this machine (Windows).

Two files, about 18.6 GB in total:
  Qwen3.6-35B-A3B-UD-IQ4_XS.gguf  (17.7 GB)  the language model, 4-bit
  mmproj-F16.gguf                 ( 0.9 GB)  the vision projector (lets the model read images)

Why IQ4_XS and not the usual Q4_K_M: Q4_K_M is 22.1 GB, which leaves no room for the
context cache on a 24 GB L4. See the LLM comparative review, section 4.

The files land in $env:MODEL_DIR\qwen3.6-35b-a3b (default: ml\models\qwen3.6-35b-a3b).
*.gguf is git-ignored, so they can never be committed by accident.

Usage (PowerShell, from anywhere, with the ml virtual environment active):
  .\ml\serving\download_model.ps1
Needs the `hf` command, which comes with `pip install -r ml\requirements.txt`.
#>

$ErrorActionPreference = 'Stop'

function Get-Setting([string]$Name, [string]$Default) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrEmpty($value)) { return $Default }
    return $value
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$ModelDir = Get-Setting 'MODEL_DIR' 'ml\models'
if (-not [System.IO.Path]::IsPathRooted($ModelDir)) {
    $ModelDir = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($RepoRoot, $ModelDir))
}
$TargetDir = Join-Path $ModelDir 'qwen3.6-35b-a3b'

$HfRepo = 'unsloth/Qwen3.6-35B-A3B-GGUF'
$ModelFile = 'Qwen3.6-35B-A3B-UD-IQ4_XS.gguf'
$MmprojFile = 'mmproj-F16.gguf'
# Pin a commit hash here once the pilot is signed off, so everyone runs identical weights.
$Revision = Get-Setting 'HF_MODEL_REVISION' 'main'

if (-not (Get-Command hf -ErrorAction SilentlyContinue)) {
    Write-Host "error: the 'hf' command was not found." -ForegroundColor Red
    Write-Host 'Activate the ml virtual environment (ml\.venv\Scripts\Activate.ps1) and run: pip install -r ml\requirements.txt'
    exit 1
}

New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

# Already downloaded? Exact sizes from the Hugging Face file listing (main, Dec 2026).
# Without this, a re-run fails the free-space check below because the files themselves fill the disk.
$expected = @{ $ModelFile = 17730509792; $MmprojFile = 899283680 }
$complete = $true
foreach ($name in $expected.Keys) {
    $path = Join-Path $TargetDir $name
    if (-not (Test-Path -LiteralPath $path) -or (Get-Item -LiteralPath $path).Length -ne $expected[$name]) {
        $complete = $false
    }
}
if ($complete -and $Revision -eq 'main') {
    Write-Host "Both files are already in $TargetDir with the expected sizes; nothing to download."
    Write-Host 'Next: .\ml\serving\start_server.ps1'
    exit 0
}

# Rough free-space check: the download needs about 19 GB.
$drive = New-Object System.IO.DriveInfo ([System.IO.Path]::GetPathRoot($TargetDir))
$freeGb = [math]::Floor($drive.AvailableFreeSpace / 1GB)
if ($freeGb -lt 20) {
    Write-Host "error: only $freeGb GB free on $($drive.Name); need about 20 GB." -ForegroundColor Red
    exit 1
}

Write-Host "Downloading $ModelFile and $MmprojFile from $HfRepo@$Revision"
Write-Host "into $TargetDir (resumes if interrupted)..."

& hf download $HfRepo $ModelFile $MmprojFile --revision $Revision --local-dir $TargetDir
if ($LASTEXITCODE -ne 0) {
    Write-Host "error: hf download failed (exit code $LASTEXITCODE). Re-run to resume." -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host ''
Write-Host 'Done. Files:'
Get-ChildItem -Path $TargetDir -Filter '*.gguf' |
    Format-Table Name, @{ Name = 'Size (GB)'; Expression = { [math]::Round($_.Length / 1GB, 1) } } -AutoSize |
    Out-Host
Write-Host 'Next: .\ml\serving\start_server.ps1'
