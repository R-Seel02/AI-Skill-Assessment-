# Running Qwen3.6-35B-A3B on the L4 VM, and the FERMAT baseline

This runbook covers two things:

1. **Serving.** The model runs on the VM's NVIDIA L4 (24 GB) through llama.cpp's `llama-server`, which exposes an OpenAI-compatible API on `localhost:8080`. Nothing is sent off the machine.
2. **Baseline.** Before anyone trains or prompt-tunes anything, we measure how well the *untuned* model spots errors in handwritten math, using the public FERMAT benchmark. Every later change gets compared against this number.

```
python -m skill_assessment.eval.fermat ──HTTP (localhost:8080)──▶ llama-server ──▶ L4 GPU
        │                                                        (model + vision projector)
        └── reads FERMAT photos from Hugging Face (cached in ~/.cache/huggingface)
```

No training happens here and no model weights change. No student data is involved: FERMAT's handwriting comes from the dataset's annotators.

## What gets downloaded

| File | Size | What it is |
|---|---|---|
| `Qwen3.6-35B-A3B-UD-IQ4_XS.gguf` | 17.7 GB | The model, 4-bit. The usual Q4_K_M is 22.1 GB and leaves no room for the context cache on 24 GB. |
| `mmproj-F16.gguf` | 0.9 GB | Vision projector. Without it the model cannot read images. |
| FERMAT dataset | ~4.8 GB | 2,244 handwritten solutions with labels. Gated, CC BY 4.0. |

All three are git-ignored (`*.gguf`, the Hugging Face cache lives outside the repo).

## 1. Check the GPU

```bash
nvidia-smi            # should list an NVIDIA L4 with ~23 GB
nvcc --version        # CUDA toolkit, needed to build llama.cpp
```

If `nvcc` is missing, install the CUDA toolkit that matches the driver. Unsloth reports that **CUDA 13.2 can produce gibberish** with these models; use an earlier version or 13.3+.

## 2. Build llama.cpp with CUDA

The commands assume Ubuntu; adjust the package manager otherwise.

```bash
sudo apt-get update
sudo apt-get install -y build-essential cmake git libssl-dev tmux

git clone https://github.com/ggml-org/llama.cpp ~/llama.cpp
cd ~/llama.cpp
# 89 = the L4's compute capability (Ada). Building for one architecture is much faster.
cmake -B build -DGGML_CUDA=ON -DCMAKE_CUDA_ARCHITECTURES=89
cmake --build build --config Release -j --target llama-server
./build/bin/llama-server --version
```

`start_server.sh` looks for the binary at `~/llama.cpp/build/bin/llama-server`. If you built it elsewhere, set `LLAMA_SERVER=/path/to/llama-server`.

## 3. Set up the Python environment

From the repo root, as in the main README:

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]" -r requirements.txt
cd ..
```

This also installs the `hf` command used below.

## 4. Download the model

```bash
bash ml/serving/download_model.sh
```

Files go to `ml/models/qwen3.6-35b-a3b/`. The script checks free disk space first and resumes if interrupted.

## 5. Start the server

Run it inside tmux so it keeps going after you disconnect:

```bash
tmux new -s llm
bash ml/serving/start_server.sh
# detach with Ctrl-b then d; reattach later with: tmux attach -t llm
```

Every setting is explained at the top of [`ml/serving/start_server.sh`](../ml/serving/start_server.sh) and can be overridden with an environment variable (listed in `.env.example`). Anything after the script name is passed straight to `llama-server`.

Loading takes a minute or two. While it loads, read the log. llama.cpp's `--fit` (on by default) places as much as it can on the GPU, and it logs anything it had to move to system RAM. If it moved layers or experts to the CPU, the server works but is slower. In that case lower `LLM_CTX_SIZE` and restart.

## 6. Check that it works

From a second terminal on the VM:

```bash
curl -s localhost:8080/health                 # {"status":"ok"} once loaded
curl -s localhost:8080/v1/models | python3 -m json.tool   # input_modalities should include "image"
nvidia-smi                                    # memory used by llama-server

curl -s localhost:8080/v1/chat/completions -H 'Content-Type: application/json' -d '{
  "messages": [{"role": "user", "content": "What is the derivative of x^3 sin x? One line."}],
  "chat_template_kwargs": {"enable_thinking": false}
}' | python3 -m json.tool
```

To try the built-in chat page from your laptop, tunnel the port over SSH and open http://localhost:8080:

```bash
ssh -L 8080:127.0.0.1:8080 <user>@<vm-address>
```

The server listens on `127.0.0.1` only, and it has no login. Do not expose it on `0.0.0.0` without `--api-key` and a firewall rule.

## 7. Run the FERMAT baseline

**One-time access.** While logged in to Hugging Face, open https://huggingface.co/datasets/ai4bharat/FERMAT and accept the terms. Then, on the VM:

```bash
hf auth login      # paste a read-only token from https://huggingface.co/settings/tokens
```

**Runs.** From `ml/` with the virtual environment active and the server running:

```bash
# 1. Small timing run first (also triggers the one-time ~4.8 GB dataset download)
python -m skill_assessment.eval.fermat run --limit 20

# 2. A 100-item sample, thinking off and on (same items both times)
python -m skill_assessment.eval.fermat run --limit 100 --out outputs/fermat/s100-off
python -m skill_assessment.eval.fermat run --limit 100 --thinking on --out outputs/fermat/s100-on

# 3. How noisy is one run? Same items, different sampling seed
python -m skill_assessment.eval.fermat run --limit 100 --sampling-seed 1 --out outputs/fermat/s100-off-seed1

# 4. Full benchmark (thinking off) once the numbers above look sane
python -m skill_assessment.eval.fermat run --out outputs/fermat/full-off
```

- **Timing.** The script prints seconds per item and an ETA as it goes. Time step 1 before committing to anything bigger. Thinking mode is much slower: each answer can include thousands of reasoning tokens, capped by `--thinking-budget` (default 8192).
- **Resuming.** If a run stops (SSH drop, server restart), run the same command with the same `--out`. Finished items are skipped and failed ones are retried. The script refuses to reuse a directory with different settings, so results never get mixed.
- **Outputs.** Each run directory (under `ml/outputs/`, git-ignored) holds:
  - `results.jsonl`: one line per item with the gold label, the model's verdict, its full answer text, token counts and timing.
  - `summary.md` / `summary.json`: the metrics, overall and broken down by grade, math domain, handwriting legibility and photo quality.
  - `run_config.json`: every setting used.
- **Re-summarizing.** `python -m skill_assessment.eval.fermat summarize --out <dir>` rebuilds the summary from `results.jsonl`.
- **All options.** `python -m skill_assessment.eval.fermat run --help`.

## 8. Reading the results

The task: the model sees a photo of a handwritten question and solution and says whether the solution contains an error (1) or not (0). The prompt is FERMAT's own (its experiment 1.1.2), so numbers are roughly comparable with the paper's.

- **Do not judge by raw accuracy.** Most FERMAT items contain a real error. A model that always answers "error" scores high accuracy while checking nothing. The summary prints that "always error" score next to the real one.
- **Balanced accuracy** is the headline number. It averages *recall* (real errors caught) and *specificity* (harmless changes correctly passed). 50% means no better than always giving the same answer.
- **No verdict** counts as wrong. This covers answers that don't end in `**Error:** 0/1` and requests that failed. If there are many, open `results.jsonl` and read the `content` field. `finish_reason: "length"` means the answer was cut off: raise `--max-tokens` or lower `--thinking-budget`.
- **Noise.** Sampling follows Qwen's recommended settings rather than greedy decoding, so two runs differ. The seed-1 rerun in step 7 shows by how much. Treat differences smaller than that as noise.
- **What it does and does not tell us.** FERMAT is grades 7–12. Its errors were planted by annotators, and the handwriting is theirs. It is a proxy for "can the model read handwritten math and notice a mistake". It does not show performance on our course's students. That needs the instructor-labeled pilot set from the LLM comparative review, once the course is assigned.
- **Not measured yet.** FERMAT also scores error *localization* and *correction*, using a separate judge model. Having Qwen grade its own answers would inflate the scores, so that is left for a follow-up.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `CUDA out of memory` at startup | `LLM_CTX_SIZE=16384 bash ml/serving/start_server.sh`. Still failing: add `LLM_N_CPU_MOE=4` and raise it until it fits (slower). |
| Server is very slow | Check the startup log for layers/experts placed on the CPU, and `nvidia-smi` for GPU use. Lower `LLM_CTX_SIZE` so everything fits on the GPU. |
| Gibberish output | Avoid CUDA 13.2. Try `bash ml/serving/start_server.sh -ctk bf16 -ctv bf16`. |
| Requests fail with a context-size error | Lower `--max-image-side` (e.g. 1024) or raise `LLM_CTX_SIZE`. |
| Baseline says the model "does not accept images" | The server started without `--mmproj`: re-run `download_model.sh`, check the file exists. |
| `Could not load ai4bharat/FERMAT` / 401 / 403 | Accept the dataset terms on Hugging Face, then `hf auth login` on the VM. |
| `llama-server not found` | Build step 2, or `LLAMA_SERVER=/path/to/llama-server`. |
