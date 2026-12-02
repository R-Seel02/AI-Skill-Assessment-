#!/usr/bin/env bash
# Start llama-server with Qwen3.6-35B-A3B on the L4 VM.
#
# What this does: loads the model and its vision projector onto the GPU and serves an
# OpenAI-compatible chat API at http://$LLM_HOST:$LLM_PORT/v1/chat/completions.
# Nothing is sent anywhere else; inference runs entirely on this machine.
#
# Usage:
#   bash ml/serving/start_server.sh                 # defaults below
#   LLM_CTX_SIZE=16384 bash ml/serving/start_server.sh
#   bash ml/serving/start_server.sh --verbose       # extra args go straight to llama-server
#
# Run it inside tmux (or screen) so it keeps running after you disconnect from SSH.
# Full walkthrough and troubleshooting: docs/l4-serving.md

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# ---- Where things are -------------------------------------------------------------------
# Path to the llama-server binary built with CUDA (see docs/l4-serving.md, step 2).
LLAMA_SERVER="${LLAMA_SERVER:-$HOME/llama.cpp/build/bin/llama-server}"

MODEL_DIR="${MODEL_DIR:-ml/models}"
if [[ "$MODEL_DIR" != /* ]]; then
  MODEL_DIR="$REPO_ROOT/${MODEL_DIR#./}"
fi
MODEL_FILE="${LLM_MODEL_FILE:-$MODEL_DIR/qwen3.6-35b-a3b/Qwen3.6-35B-A3B-UD-IQ4_XS.gguf}"
MMPROJ_FILE="${LLM_MMPROJ_FILE:-$MODEL_DIR/qwen3.6-35b-a3b/mmproj-F16.gguf}"

# ---- Network ----------------------------------------------------------------------------
# 127.0.0.1 = only programs on this VM can reach the server. The API has no login, so do not
# change this to 0.0.0.0 unless you also pass --api-key and the VM firewall blocks outsiders.
HOST="${LLM_HOST:-127.0.0.1}"
PORT="${LLM_PORT:-8080}"
# Name clients see in /v1/models and send as "model" in requests.
ALIAS="${LLM_MODEL:-qwen3.6-35b-a3b}"

# ---- Memory -----------------------------------------------------------------------------
# Context window in tokens, shared by all slots. 32K covers an image (~1-2K tokens), the
# prompt, and a capped thinking trace. Lower it first if you run out of GPU memory.
CTX_SIZE="${LLM_CTX_SIZE:-32768}"
# Requests handled at once. Each slot gets CTX_SIZE / PARALLEL tokens. Keep 1 on one L4.
PARALLEL="${LLM_PARALLEL:-1}"
# If the model does not fit, move the expert weights of the first N layers to system RAM.
# Slower, but works. 0 = everything on the GPU.
N_CPU_MOE="${LLM_N_CPU_MOE:-0}"

if [[ ! -x "$LLAMA_SERVER" ]]; then
  if command -v llama-server >/dev/null 2>&1; then
    LLAMA_SERVER="$(command -v llama-server)"
  else
    echo "error: llama-server not found at $LLAMA_SERVER" >&2
    echo "Build llama.cpp with CUDA (docs/l4-serving.md, step 2) or set LLAMA_SERVER=/path/to/llama-server" >&2
    exit 1
  fi
fi
for f in "$MODEL_FILE" "$MMPROJ_FILE"; do
  if [[ ! -f "$f" ]]; then
    echo "error: missing $f" >&2
    echo "Run: bash ml/serving/download_model.sh" >&2
    exit 1
  fi
done

args=(
  --model "$MODEL_FILE"
  --mmproj "$MMPROJ_FILE"   # vision projector: without it the model cannot read images
  --alias "$ALIAS"
  --host "$HOST"
  --port "$PORT"
  --ctx-size "$CTX_SIZE"
  --parallel "$PARALLEL"
  --jinja                   # use the model's own chat template (needed for thinking on/off)
  # Default sampling = Qwen's recommended settings for thinking mode. The FERMAT script
  # sends its own settings per request, so these only apply to other clients.
  --temp 1.0
  --top-p 0.95
  --top-k 20
  --min-p 0.0
)
# GPU layers and flash attention are left on llama.cpp's defaults: with --fit (on by default)
# it puts as much as fits on the GPU and logs anything it had to move to system RAM.
if (( N_CPU_MOE > 0 )); then
  args+=(--n-cpu-moe "$N_CPU_MOE")
fi

echo "Starting $LLAMA_SERVER"
echo "  model:   $MODEL_FILE"
echo "  vision:  $MMPROJ_FILE"
echo "  serving: http://$HOST:$PORT  (model name: $ALIAS, context: $CTX_SIZE, slots: $PARALLEL)"
echo "Ready when 'curl http://$HOST:$PORT/health' returns {\"status\":\"ok\"}."
echo

exec "$LLAMA_SERVER" "${args[@]}" "$@"
