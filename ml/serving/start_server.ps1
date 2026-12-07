<#
Start llama-server with Qwen3.6-35B-A3B on the L4 VM (Windows).

What this does: loads the model and its vision projector onto the GPU and serves an
OpenAI-compatible chat API at http://LLM_HOST:LLM_PORT/v1/chat/completions.
Nothing is sent anywhere else; inference runs entirely on this machine.

Usage (PowerShell, from the repo root):
  .\ml\serving\start_server.ps1                       # defaults below
  $env:LLM_CTX_SIZE = '16384'; .\ml\serving\start_server.ps1
  .\ml\serving\start_server.ps1 --verbose             # extra args go straight to llama-server

Leave this window open. Disconnecting from Remote Desktop keeps it running; signing out of
Windows or closing the window stops the server.
Full walkthrough and troubleshooting: docs\l4-serving.md
#>

$PassThroughArgs = @($args)
$ErrorActionPreference = 'Stop'

function Get-Setting([string]$Name, [string]$Default) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrEmpty($value)) { return $Default }
    return $value
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

# ---- Where things are -------------------------------------------------------------------
# llama-server.exe from install_llama_cpp.ps1 (docs\l4-serving.md, step 2).
$LlamaServer = Get-Setting 'LLAMA_SERVER' (Join-Path $env:USERPROFILE 'llama.cpp\llama-server.exe')

$ModelDir = Get-Setting 'MODEL_DIR' 'ml\models'
if (-not [System.IO.Path]::IsPathRooted($ModelDir)) {
    $ModelDir = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($RepoRoot, $ModelDir))
}
$DefaultModelDir = Join-Path $ModelDir 'qwen3.6-35b-a3b'
$ModelFile = Get-Setting 'LLM_MODEL_FILE' (Join-Path $DefaultModelDir 'Qwen3.6-35B-A3B-UD-IQ4_XS.gguf')
$MmprojFile = Get-Setting 'LLM_MMPROJ_FILE' (Join-Path $DefaultModelDir 'mmproj-F16.gguf')

# ---- Network ----------------------------------------------------------------------------
# 127.0.0.1 = only programs on this VM can reach the server. The API has no login, so do not
# change this to 0.0.0.0 unless you also pass --api-key and the firewall blocks outsiders.
$HostAddress = Get-Setting 'LLM_HOST' '127.0.0.1'
$Port = Get-Setting 'LLM_PORT' '8080'
# Name clients see in /v1/models and send as "model" in requests.
$Alias = Get-Setting 'LLM_MODEL' 'qwen3.6-35b-a3b'

# ---- Memory -----------------------------------------------------------------------------
# Context window in tokens, shared by all slots. 32K covers an image (about 1-2K tokens), the
# prompt, and a capped thinking trace. Lower it first if you run out of GPU memory.
$CtxSize = Get-Setting 'LLM_CTX_SIZE' '32768'
# Requests handled at once. Each slot gets CtxSize / Parallel tokens. Keep 1 on one L4.
$Parallel = Get-Setting 'LLM_PARALLEL' '1'
# If the model does not fit, move the expert weights of the first N layers to system RAM.
# Slower, but works. 0 = everything on the GPU.
$NCpuMoe = Get-Setting 'LLM_N_CPU_MOE' '0'

if (-not (Test-Path -LiteralPath $LlamaServer)) {
    $found = Get-Command llama-server -ErrorAction SilentlyContinue
    if ($found) {
        $LlamaServer = $found.Path
    } else {
        Write-Host "error: llama-server.exe not found at $LlamaServer" -ForegroundColor Red
        Write-Host 'Run .\ml\serving\install_llama_cpp.ps1 (docs\l4-serving.md, step 2) or set $env:LLAMA_SERVER.'
        exit 1
    }
}
foreach ($file in @($ModelFile, $MmprojFile)) {
    if (-not (Test-Path -LiteralPath $file)) {
        Write-Host "error: missing $file" -ForegroundColor Red
        Write-Host 'Run: .\ml\serving\download_model.ps1'
        exit 1
    }
}

$serverArgs = @(
    '--model', $ModelFile,
    '--mmproj', $MmprojFile,      # vision projector: without it the model cannot read images
    '--alias', $Alias,
    '--host', $HostAddress,
    '--port', $Port,
    '--ctx-size', $CtxSize,
    '--parallel', $Parallel,
    '--jinja',                    # use the model's own chat template (needed for thinking on/off)
    # Default sampling = Qwen's recommended settings for thinking mode. The FERMAT script
    # sends its own settings per request, so these only apply to other clients.
    '--temp', '1.0',
    '--top-p', '0.95',
    '--top-k', '20',
    '--min-p', '0.0'
)
# GPU layers and flash attention are left on llama.cpp's defaults: with --fit (on by default)
# it puts as much as fits on the GPU and logs anything it had to move to system RAM.
if ([int]$NCpuMoe -gt 0) {
    $serverArgs += @('--n-cpu-moe', $NCpuMoe)
}
$serverArgs += $PassThroughArgs

Write-Host "Starting $LlamaServer"
Write-Host "  model:   $ModelFile"
Write-Host "  vision:  $MmprojFile"
Write-Host "  serving: http://${HostAddress}:$Port  (model name: $Alias, context: $CtxSize, slots: $Parallel)"
Write-Host "Ready when the log says the server is listening; check with:"
Write-Host "  Invoke-RestMethod http://${HostAddress}:$Port/health"
Write-Host ''

& $LlamaServer @serverArgs
exit $LASTEXITCODE
