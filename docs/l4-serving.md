# Running Qwen3.6-35B-A3B on the L4 VM (Windows 10), and the FERMAT baseline

This runbook covers two things:

1. **Serving.** The model runs on the VM's NVIDIA L4 (24 GB) through llama.cpp's `llama-server.exe`, which exposes an OpenAI-compatible API on `127.0.0.1:8080`. Nothing is sent off the machine.
2. **Baseline.** Before anyone trains or prompt-tunes anything, we measure how well the *untuned* model spots errors in handwritten math, using the public FERMAT benchmark. Every later change gets compared against this number.

```
python -m skill_assessment.eval.fermat ──HTTP (127.0.0.1:8080)──▶ llama-server.exe ──▶ L4 GPU
        │                                                          (model + vision projector)
        └── reads FERMAT photos from Hugging Face (cached under %USERPROFILE%\.cache\huggingface)
```

No training happens here and no model weights change. No student data is involved: FERMAT's handwriting comes from the dataset's annotators.

All commands are for **Windows PowerShell** on the VM, run from the repo folder unless a step says otherwise. Use a normal PowerShell window, not PowerShell ISE.

## What gets downloaded

| What | Size | Where |
|---|---|---|
| llama.cpp (CUDA build + CUDA runtime DLLs) | ~1 GB | `%USERPROFILE%\llama.cpp` |
| `Qwen3.6-35B-A3B-UD-IQ4_XS.gguf`: the model, 4-bit | 17.7 GB | `ml\models\qwen3.6-35b-a3b` |
| `mmproj-F16.gguf`: vision projector, without it the model cannot read images | 0.9 GB | same |
| FERMAT dataset: 2,244 handwritten solutions with labels (gated, CC BY 4.0) | ~4.8 GB, plus a processed copy about as large | `%USERPROFILE%\.cache\huggingface` |

Plan for about **30 GB free**. The usual 4-bit file (Q4_K_M, 22.1 GB) is not used because it leaves no room for the context cache on 24 GB. `*.gguf` and the Hugging Face cache are outside git, so none of this can be committed by accident.

## 0. One-time Windows setup

**Allow PowerShell scripts for your account.** Windows 10 blocks all `.ps1` scripts by default, including the Python virtual-environment activation script:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

If university policy blocks that, run each script as `powershell -ExecutionPolicy Bypass -File .\ml\serving\<script>.ps1`. In that case, skip `Activate.ps1` and call `ml\.venv\Scripts\python.exe` directly.

**Install the tools if they are missing:**

| Tool | Check | Install |
|---|---|---|
| Git | `git --version` | [Git for Windows](https://git-scm.com/download/win) |
| Python 3.11 | `py -3.11 --version` | [python.org](https://www.python.org/downloads/windows/); tick "Add python.exe to PATH" |
| NVIDIA driver | `nvidia-smi` | Usually installed by whoever set up the VM; the L4 uses NVIDIA's data-center driver |

After installing Git or Python, **close and reopen PowerShell**: a window opened before the install cannot see the new commands.

Then clone the repo. Until PR #3 is merged, the scripts exist only on its branch:

```powershell
git clone -b 39-l4-serving-and-fermat-baseline https://github.com/R-Seel02/AI-Skill-Assessment-.git
cd AI-Skill-Assessment-
```

Already cloned `main`? Run `git checkout 39-l4-serving-and-fermat-baseline` instead. Run `git pull` before each session to pick up fixes.

## 1. Check the GPU

```powershell
nvidia-smi
```

Check three things in the output:

- **The GPU is listed.** It should say NVIDIA L4 with about 23 GB.
- **"CUDA Version" at the top right.** Step 2 uses it to pick the matching llama.cpp build.
- **The driver mode** (`TCC` or `WDDM`, shown next to the GPU name). Under WDDM, Windows can hold some GPU memory for display use. With nothing running, the memory-usage column should be near zero. If it isn't, and later the model does not fit, ask whoever manages the VM whether the L4 can run in TCC mode.

## 2. Install llama.cpp

```powershell
.\ml\serving\install_llama_cpp.ps1
```

This downloads the official prebuilt Windows CUDA release of llama.cpp from GitHub. It picks the CUDA 12.4 or 13.5 build to match the "CUDA Version" that `nvidia-smi` reports, and unzips it with its CUDA runtime DLLs into `%USERPROFILE%\llama.cpp`. No Visual Studio or CUDA Toolkit is needed.

- **Options:** `-Tag b13053` pins a specific build. `-Cuda 12.4` forces a build.
- **Missing DLL error:** if the script ends with an error about `VCRUNTIME140.dll` or `MSVCP140.dll`, install the Microsoft Visual C++ Redistributable (x64) and re-run.

## 3. Set up the Python environment

```powershell
cd ml
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]" -r requirements.txt
cd ..
```

This also installs the `hf` command used below. In every new PowerShell window, activate the environment again with `.\ml\.venv\Scripts\Activate.ps1` (from the repo folder).

## 4. Download the model

```powershell
.\ml\serving\download_model.ps1
```

Files go to `ml\models\qwen3.6-35b-a3b\`. The script checks free disk space first and resumes if interrupted. To store them on another drive, set `$env:MODEL_DIR = 'D:\models'` before running it and before starting the server.

## 5. Start the server

Open a **separate PowerShell window** just for the server, go to the repo folder, and run:

```powershell
.\ml\serving\start_server.ps1
```

- **Keeping it running:** leave the window open. Disconnecting from Remote Desktop (closing the RDP window, or Start → Disconnect) keeps it running, unless the VM is set to sign out disconnected sessions. **Signing out**, closing the window or a reboot (including Windows Update) stops it. Run the command again afterwards.
- **Changing settings:** every setting is explained at the top of [`ml/serving/start_server.ps1`](../ml/serving/start_server.ps1). Override one for this window with `$env:NAME = 'value'` before starting; all names are listed in `.env.example`. Anything after the script name goes straight to `llama-server`, e.g. `.\ml\serving\start_server.ps1 --verbose`.
- **Read the log while it loads** (a minute or two). llama.cpp's `--fit` (on by default) places as much as it can on the GPU and logs anything it had to move to system RAM. If it moved layers or experts to the CPU, the server works but is slower. In that case lower `LLM_CTX_SIZE` and restart.

## 6. Check that it works

In a second PowerShell window:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/health          # status: ok once loaded
(Invoke-RestMethod http://127.0.0.1:8080/v1/models).data | ConvertTo-Json -Depth 5   # input_modalities should include "image"
nvidia-smi                                               # memory used by llama-server

$body = @{
    messages = @(@{ role = 'user'; content = 'What is the derivative of x^3 sin x? One line.' })
    chat_template_kwargs = @{ enable_thinking = $false }
} | ConvertTo-Json -Depth 5
(Invoke-RestMethod http://127.0.0.1:8080/v1/chat/completions -Method Post -ContentType 'application/json' -Body $body).choices[0].message.content
```

- **Don't use plain `curl`.** In Windows PowerShell 5.1, `curl` is an alias for `Invoke-WebRequest`, not real curl. Use the commands above, or type `curl.exe`.
- **Chat page:** for a quick manual test, open http://127.0.0.1:8080 in a browser on the VM.
- **Keep it local:** the server listens on `127.0.0.1` only and has no login. Do not change `LLM_HOST` to `0.0.0.0` without `--api-key` and a firewall rule.

## 7. Run the FERMAT baseline

**One-time access.** While logged in to Hugging Face, open https://huggingface.co/datasets/ai4bharat/FERMAT and accept the terms. Then, on the VM with the environment active:

```powershell
hf auth login      # paste a read-only token from https://huggingface.co/settings/tokens
```

The dataset is cached under `%USERPROFILE%\.cache\huggingface` (about 10 GB with the processed copy). To keep it off `C:`, set it permanently and open a new window:

```powershell
[Environment]::SetEnvironmentVariable('HF_HOME', 'D:\hf-cache', 'User')
```

**Runs.** From the `ml` folder, with the environment active and the server running:

```powershell
cd ml

# 1. Small timing run first (also triggers the one-time dataset download)
python -m skill_assessment.eval.fermat run --limit 20

# 2. A 100-item sample, thinking off and on (same items both times)
python -m skill_assessment.eval.fermat run --limit 100 --out outputs\fermat\s100-off
python -m skill_assessment.eval.fermat run --limit 100 --thinking on --out outputs\fermat\s100-on

# 3. How noisy is one run? Same items, different sampling seed
python -m skill_assessment.eval.fermat run --limit 100 --sampling-seed 1 --out outputs\fermat\s100-off-seed1

# 4. Full benchmark (thinking off) once the numbers above look sane
python -m skill_assessment.eval.fermat run --out outputs\fermat\full-off
```

- **Timing.** The script prints seconds per item and an ETA as it goes. Time step 1 before committing to anything bigger. Thinking mode is much slower: each answer can include thousands of reasoning tokens, capped by `--thinking-budget` (default 8192).
- **Resuming.** If a run stops (RDP sign-out, server restart, reboot), run the same command with the same `--out`. Finished items are skipped and failed ones are retried. The script refuses to reuse a directory with different settings, so results never get mixed.
- **Outputs.** Each run folder (under `ml\outputs\`, git-ignored) holds:
  - `results.jsonl`: one line per item with the gold label, the model's verdict, its full answer text, token counts and timing.
  - `summary.md` / `summary.json`: the metrics, overall and broken down by grade, math domain, handwriting legibility and photo quality.
  - `run_config.json`: every setting used.
- **Re-summarizing.** `python -m skill_assessment.eval.fermat summarize --out <folder>` rebuilds the summary from `results.jsonl`.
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
| "running scripts is disabled on this system" | Step 0: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or `powershell -ExecutionPolicy Bypass -File <script>`. |
| `VCRUNTIME140.dll` / `MSVCP140.dll` was not found | Install the Microsoft Visual C++ Redistributable (x64). |
| `CUDA out of memory` at startup | `$env:LLM_CTX_SIZE = '16384'` then start again. Still failing: also `$env:LLM_N_CPU_MOE = '4'`, raising it until it fits (slower). Check `nvidia-smi` for memory already in use (step 1, WDDM). |
| Server is very slow | Check the startup log for layers/experts placed on the CPU, and `nvidia-smi` for GPU use. Lower `LLM_CTX_SIZE` so everything fits on the GPU. |
| Gibberish output | Reinstall with the other CUDA build (`.\ml\serving\install_llama_cpp.ps1 -Cuda 12.4`), or try `.\ml\serving\start_server.ps1 -ctk bf16 -ctv bf16`. |
| Server stopped on its own | You signed out, or the VM rebooted. Start it again (step 5); resume baseline runs with the same `--out`. |
| Requests fail with a context-size error | Lower `--max-image-side` (e.g. 1024) or raise `LLM_CTX_SIZE`. |
| Baseline says the model "does not accept images" | The vision projector is missing: re-run `download_model.ps1` and check `mmproj-F16.gguf` exists. |
| `Could not load ai4bharat/FERMAT` / 401 / 403 | Accept the dataset terms on Hugging Face, then `hf auth login` on the VM. |
| Hugging Face warns that symlinks are not supported | Harmless on Windows: the cache stores full copies instead (more disk). Silence it with `$env:HF_HUB_DISABLE_SYMLINKS_WARNING = '1'`. |
| `llama-server.exe not found` | Step 2, or `$env:LLAMA_SERVER = 'C:\path\to\llama-server.exe'`. |
| `curl` prints a strange table or asks for parameters | That is PowerShell's alias. Use `Invoke-RestMethod` (step 6) or `curl.exe`. |
