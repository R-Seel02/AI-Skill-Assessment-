<#
Install llama.cpp (llama-server.exe) with NVIDIA CUDA support on Windows.

What this does: downloads two zips from the official llama.cpp GitHub release and unzips them
into one folder (default: %USERPROFILE%\llama.cpp):
  llama-<tag>-bin-win-cuda-<ver>-x64.zip    llama-server.exe and the CUDA backend
  cudart-llama-bin-win-cuda-<ver>-x64.zip   the CUDA runtime DLLs it needs
No compiler, Visual Studio or CUDA Toolkit is needed; only the NVIDIA driver.

Which CUDA build: the script reads "CUDA Version" from nvidia-smi. 13 or higher gets the
CUDA 13.5 build, 12.x gets the CUDA 12.4 build. Override with -Cuda 12.4 or -Cuda 13.5.

Usage (PowerShell, from the repo root):
  .\ml\serving\install_llama_cpp.ps1
  .\ml\serving\install_llama_cpp.ps1 -Tag b7400      # a specific release instead of the latest
  .\ml\serving\install_llama_cpp.ps1 -Cuda 12.4

Stop llama-server before re-running this to upgrade: Windows will not overwrite a running .exe.
Releases: https://github.com/ggml-org/llama.cpp/releases
#>
param(
    [string]$Cuda = '',
    [string]$Tag = 'latest',
    [string]$InstallDir = (Join-Path $env:USERPROFILE 'llama.cpp')
)

$ErrorActionPreference = 'Stop'
# Windows PowerShell 5.1: the progress bar makes Invoke-WebRequest many times slower,
# and older .NET defaults may not offer TLS 1.2, which GitHub requires.
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

function Stop-WithError([string]$Message) {
    Write-Host "error: $Message" -ForegroundColor Red
    exit 1
}

# ---- Pick the CUDA build ---------------------------------------------------------------
if (-not $Cuda) {
    if (-not (Get-Command nvidia-smi -ErrorAction SilentlyContinue)) {
        Stop-WithError 'nvidia-smi not found. Install the NVIDIA driver for the L4 first (docs/l4-serving.md, step 1).'
    }
    $smiText = (& nvidia-smi) -join "`n"
    if ($smiText -notmatch 'CUDA Version:\s*(\d+)\.(\d+)') {
        Stop-WithError 'Could not read "CUDA Version" from nvidia-smi. Pass -Cuda 12.4 or -Cuda 13.5.'
    }
    $driverCuda = "$($Matches[1]).$($Matches[2])"
    if ([int]$Matches[1] -ge 13) { $Cuda = '13.5' } else { $Cuda = '12.4' }
    Write-Host "Driver supports CUDA $driverCuda -> using the CUDA $Cuda build."
}
if ($Cuda -ne '12.4' -and $Cuda -ne '13.5') {
    Stop-WithError "-Cuda must be 12.4 or 13.5 (the Windows x64 builds llama.cpp publishes), not '$Cuda'."
}

# ---- Find the release ------------------------------------------------------------------
if ($Tag -eq 'latest') {
    $apiUrl = 'https://api.github.com/repos/ggml-org/llama.cpp/releases/latest'
} else {
    $apiUrl = "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$Tag"
}
# -UserAgent, not -Headers: Windows PowerShell 5.1 refuses to set User-Agent through -Headers.
$release = Invoke-RestMethod -Uri $apiUrl -UserAgent 'evergrow-setup' -UseBasicParsing
$tagName = $release.tag_name
$wanted = @("llama-$tagName-bin-win-cuda-$Cuda-x64.zip", "cudart-llama-bin-win-cuda-$Cuda-x64.zip")
$assets = @()
foreach ($name in $wanted) {
    $asset = $release.assets | Where-Object { $_.name -eq $name } | Select-Object -First 1
    if (-not $asset) {
        Stop-WithError "Release $tagName has no $name. Pick an older release with -Tag (see https://github.com/ggml-org/llama.cpp/releases)."
    }
    $assets += $asset
}

# ---- Download and unzip ----------------------------------------------------------------
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
$tempDir = Join-Path $env:TEMP "llama-cpp-$tagName"
New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

foreach ($asset in $assets) {
    $zipPath = Join-Path $tempDir $asset.name
    $sizeMb = [math]::Round($asset.size / 1MB)
    Write-Host "Downloading $($asset.name) ($sizeMb MB)..."
    Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zipPath -UseBasicParsing
    Write-Host "Unzipping into $InstallDir..."
    Expand-Archive -Path $zipPath -DestinationPath $InstallDir -Force
}
Get-ChildItem -Path $InstallDir -Recurse -File | Unblock-File
Remove-Item -Recurse -Force $tempDir
Set-Content -Path (Join-Path $InstallDir 'INSTALLED_RELEASE.txt') -Value "$tagName cuda-$Cuda" -Encoding ASCII

# ---- Check -----------------------------------------------------------------------------
$server = Get-ChildItem -Path $InstallDir -Recurse -Filter 'llama-server.exe' | Select-Object -First 1
if (-not $server) {
    Stop-WithError "llama-server.exe was not found under $InstallDir after unzipping."
}
Write-Host ''
Write-Host "Installed llama.cpp $tagName (CUDA $Cuda): $($server.FullName)"
& $server.FullName --version
if ($LASTEXITCODE -ne 0) {
    Write-Host 'llama-server did not start. If Windows reports a missing VCRUNTIME140.dll or MSVCP140.dll,' -ForegroundColor Yellow
    Write-Host 'install the Microsoft Visual C++ Redistributable (x64) and try again.' -ForegroundColor Yellow
    exit 1
}
if ($server.DirectoryName -ne (Resolve-Path $InstallDir).Path) {
    Write-Host "Note: set LLAMA_SERVER=$($server.FullName) before running start_server.ps1." -ForegroundColor Yellow
}
Write-Host ''
Write-Host 'Next: .\ml\serving\download_model.ps1'
