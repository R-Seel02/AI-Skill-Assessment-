#!/usr/bin/env bash
# Download the MathDx model files from Hugging Face onto this machine.
#
# Two files, ~18.6 GB total:
#   Qwen3.6-35B-A3B-UD-IQ4_XS.gguf  (17.7 GB)  the language model, 4-bit
#   mmproj-F16.gguf                 ( 0.9 GB)  the vision projector (lets the model read images)
#
# Why IQ4_XS and not the usual Q4_K_M: Q4_K_M is 22.1 GB, which leaves no room for the
# context cache on a 24 GB L4. See the LLM comparative review, section 4.
#
# The files land in $MODEL_DIR/qwen3.6-35b-a3b (default: ml/models/qwen3.6-35b-a3b).
# *.gguf is git-ignored, so they can never be committed by accident.
#
# Usage (from anywhere):  bash ml/serving/download_model.sh
# Needs the `hf` CLI, which comes with `pip install -r ml/requirements.txt`.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

MODEL_DIR="${MODEL_DIR:-ml/models}"
if [[ "$MODEL_DIR" != /* ]]; then
  MODEL_DIR="$REPO_ROOT/${MODEL_DIR#./}"
fi
TARGET_DIR="$MODEL_DIR/qwen3.6-35b-a3b"

HF_REPO="unsloth/Qwen3.6-35B-A3B-GGUF"
MODEL_FILE="Qwen3.6-35B-A3B-UD-IQ4_XS.gguf"
MMPROJ_FILE="mmproj-F16.gguf"
# Pin a commit hash here once the pilot is signed off, so everyone runs identical weights.
HF_REVISION="${HF_MODEL_REVISION:-main}"

if ! command -v hf >/dev/null 2>&1; then
  echo "error: the 'hf' command was not found." >&2
  echo "Activate the ml/ virtual environment and run: pip install -r ml/requirements.txt" >&2
  exit 1
fi

mkdir -p "$TARGET_DIR"

# Rough free-space check: the download needs ~19 GB.
free_gb=$(df -Pk "$TARGET_DIR" | awk 'NR==2 {print int($4 / 1024 / 1024)}')
if (( free_gb < 20 )); then
  echo "error: only ${free_gb} GB free under $TARGET_DIR; need about 20 GB." >&2
  exit 1
fi

echo "Downloading $MODEL_FILE and $MMPROJ_FILE from $HF_REPO@$HF_REVISION"
echo "into $TARGET_DIR (resumes if interrupted)..."

hf download "$HF_REPO" "$MODEL_FILE" "$MMPROJ_FILE" \
  --revision "$HF_REVISION" \
  --local-dir "$TARGET_DIR"

echo
echo "Done. Files:"
ls -lh "$TARGET_DIR"/*.gguf
echo
echo "Next: bash ml/serving/start_server.sh"
