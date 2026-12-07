"""Baseline: can the untuned model spot errors in handwritten math?

Runs the FERMAT benchmark's error-detection task against a model served by llama-server (or any
OpenAI-compatible server) and scores the answers.

About FERMAT (Nath et al., ACL 2025; dataset licence CC BY 4.0):
    2,244 photos of handwritten solutions to grade 7-12 math problems, including some calculus.
    An annotator altered every solution. ``has_error`` says whether the alteration is a real
    mistake (True) or a harmless surface change (False). The handwriting is the annotators',
    not students', so no student data is involved.
    https://huggingface.co/datasets/ai4bharat/FERMAT  (gated: accept the terms once, then use an
    HF token)

What a run does, per item:
    1. Shrinks the photo so its longest side is at most --max-image-side pixels.
    2. Sends photo + FERMAT's own prompt (its experiment 1.1.2: brief reasoning, then
       "**Error:** 0 or 1") to the server.
    3. Reads the 0/1 from the answer and compares it with ``has_error``.
    4. Appends one JSON line to results.jsonl, so an interrupted run resumes where it stopped.
At the end it writes summary.json and summary.md.

Read the summary with care: most FERMAT items contain a real error, so a model that always
answers "error" already scores high raw accuracy. Balanced accuracy and specificity are the
numbers that show whether the model is actually checking the work.

Usage (on the VM, in PowerShell from the ml folder, with the server running; see
docs/l4-serving.md):
    python -m skill_assessment.eval.fermat run --limit 100
    python -m skill_assessment.eval.fermat run --limit 100 --thinking on
    python -m skill_assessment.eval.fermat summarize --out <run dir>
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import os
import random
import re
import sys
import time
from collections.abc import Callable, Iterator, Mapping, Sequence
from concurrent.futures import FIRST_COMPLETED, Future, ThreadPoolExecutor, wait
from dataclasses import asdict, dataclass, replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

DATASET_ID = "ai4bharat/FERMAT"
DEFAULT_BASE_URL = "http://127.0.0.1:8080"
DEFAULT_OUT_ROOT = Path("outputs") / "fermat"  # relative to cwd; **/outputs/ is git-ignored

# Columns copied into each result line so results can be broken down later.
METADATA_FIELDS = (
    "grade",
    "domain_code",
    "subdomain_code",
    "handwriting_style",
    "image_quality",
    "rotation",
)
BREAKDOWN_FIELDS = ("grade", "domain_code", "handwriting_style", "image_quality")

# Settings that must match for a resumed run to be comparable with what is already on disk.
RUN_IDENTITY_KEYS = (
    "dataset",
    "split",
    "revision",
    "limit",
    "seed",
    "sampling_seed",
    "thinking",
    "max_tokens",
    "thinking_budget",
    "max_image_side",
    "temperature",
)

# Prompts: FERMAT experiment "1.1.2" (config.yaml in github.com/AI4Bharat/FERMAT).
# Copyright (c) 2024 Hegemon. Used under the MIT License. Stray quote characters left over from
# the YAML were removed; the wording is unchanged.
SYSTEM_PROMPT = (
    "You are a math assistant responsible for evaluating handwritten math problems at the "
    "middle or high school level. Your task is to analyze the given Image, which contains the "
    "handwritten math Question-Answer pair, and determine whether the solution contains any "
    "errors. Follow the specific instructions provided carefully and output your response "
    "strictly in the requested format. Ensure that your evaluation is precise, accurate, and "
    "based solely on the information visible in the Image."
)
USER_PROMPT = (
    "The image provided contains a handwritten math problem consisting of both a Question and "
    "an Answer at a middle or high school level. Your task is to analyze the Answer to determine "
    "whether there is any error. Begin by providing a brief reasoning for your analysis, "
    "explaining where and why you believe an error is present or absent in the Answer. If the "
    "problem is multiple-choice (MCQ), judge the presence or absence of error based only on the "
    "explanation given in the Answer, not the option selected by the student.\n\n"
    "After the reasoning, provide a binary output indicating whether an error exists "
    "(1 for error, 0 for no error).\n\n"
    "Please follow the exact format below without adding any extra information:\n\n"
    "**Reasoning:** <Brief Explanation of Error Presence or Absence>\n\n"
    "**Error:** <0 or 1>"
)
THINKING_BUDGET_MESSAGE = (
    "\n\nThinking budget reached. Give the final answer now, in the required format.\n"
)


@dataclass(frozen=True)
class Sampling:
    temperature: float
    top_p: float
    top_k: int
    min_p: float
    presence_penalty: float


# Qwen3.6 recommended settings for general tasks (Unsloth's Qwen3.6 guide).
SAMPLING = {
    False: Sampling(temperature=0.7, top_p=0.8, top_k=20, min_p=0.0, presence_penalty=1.5),
    True: Sampling(temperature=1.0, top_p=0.95, top_k=20, min_p=0.0, presence_penalty=0.0),
}
DEFAULT_MAX_TOKENS = {False: 2048, True: 12288}
DEFAULT_THINKING_BUDGET = 8192


# --------------------------------------------------------------------------------------------
# Parsing and request building
# --------------------------------------------------------------------------------------------

# Matches "**Error:** 1", "Error: 0", "**Error**: 1". The digit must stand alone, so
# "Error: 1/2 was copied wrong" does not count as an answer.
_ERROR_RE = re.compile(r"\bError\s*\**\s*:\s*\**\s*([01])(?![\d./,])", re.IGNORECASE)
_REASONING_RE = re.compile(r"\*\*Reasoning:\*\*\s*(.*?)\s*\**\s*Error\s*\**\s*:", re.S | re.I)


def parse_detection(text: str | None) -> int | None:
    """Return the model's 0/1 verdict, or None if the answer is not in the required format.

    The last match wins: the format puts the verdict at the end, after the reasoning.
    """
    if not text:
        return None
    matches = _ERROR_RE.findall(text)
    return int(matches[-1]) if matches else None


def parse_reasoning(text: str | None) -> str | None:
    if not text:
        return None
    match = _REASONING_RE.search(text)
    return match.group(1).strip() if match else None


def to_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, int | float):
        return bool(value)
    if isinstance(value, str) and value.strip().lower() in {"true", "1", "yes"}:
        return True
    if isinstance(value, str) and value.strip().lower() in {"false", "0", "no"}:
        return False
    raise ValueError(f"cannot read {value!r} as a boolean")


def _to_pil(image: Any):
    from PIL import Image

    if isinstance(image, Image.Image):
        return image
    if isinstance(image, Mapping):
        if image.get("bytes"):
            return Image.open(io.BytesIO(image["bytes"]))
        if image.get("path"):
            return Image.open(image["path"])
    if isinstance(image, bytes | bytearray):
        return Image.open(io.BytesIO(image))
    if isinstance(image, str | Path):
        return Image.open(image)
    raise TypeError(f"unsupported image type: {type(image).__name__}")


def encode_image(image: Any, max_side: int = 1536, quality: int = 90) -> str:
    """Return the image as a JPEG data URL, rotated per EXIF and no larger than max_side.

    Phone photos can be 4000+ px wide. Sent as-is they cost thousands of image tokens each and
    can overflow the context; 1536 px keeps handwriting legible at a fraction of the cost.
    """
    from PIL import Image, ImageOps

    img = ImageOps.exif_transpose(_to_pil(image)).convert("RGB")
    if max(img.size) > max_side:
        img.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def build_request(
    image_url: str,
    *,
    model: str,
    thinking: bool,
    max_tokens: int,
    thinking_budget: int | None,
    seed: int,
    sampling: Sampling,
) -> dict[str, Any]:
    """Chat-completions request body. Prompt order (text, then image) follows FERMAT."""
    body: dict[str, Any] = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": USER_PROMPT},
                    {"type": "image_url", "image_url": {"url": image_url}},
                ],
            },
        ],
        "max_tokens": max_tokens,
        "temperature": sampling.temperature,
        "top_p": sampling.top_p,
        "top_k": sampling.top_k,
        "min_p": sampling.min_p,
        "presence_penalty": sampling.presence_penalty,
        "seed": seed,
        # Qwen3.6 thinks by default; this switches it per request (llama-server feature).
        "chat_template_kwargs": {"enable_thinking": thinking},
    }
    if thinking and thinking_budget is not None and thinking_budget >= 0:
        # llama-server cuts thinking off after this many tokens and makes the model answer.
        body["reasoning_budget_tokens"] = thinking_budget
        body["reasoning_budget_message"] = THINKING_BUDGET_MESSAGE
    return body


# --------------------------------------------------------------------------------------------
# Server client
# --------------------------------------------------------------------------------------------


@dataclass
class ChatResult:
    content: str | None
    reasoning: str | None
    finish_reason: str | None
    prompt_tokens: int | None
    completion_tokens: int | None
    tokens_per_second: float | None


class ChatClient:
    """Minimal client for llama-server's OpenAI-compatible API."""

    def __init__(self, base_url: str, timeout: float = 1800.0, retries: int = 2):
        import requests

        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.retries = retries
        self._requests = requests
        self._session = requests.Session()

    def health(self) -> bool:
        try:
            r = self._session.get(f"{self.base_url}/health", timeout=10)
        except self._requests.RequestException:
            return False
        return r.status_code == 200

    def model_info(self) -> dict[str, Any]:
        r = self._session.get(f"{self.base_url}/v1/models", timeout=30)
        r.raise_for_status()
        data = r.json().get("data") or []
        return data[0] if data else {}

    def chat(self, body: Mapping[str, Any]) -> ChatResult:
        last_exc: Exception | None = None
        for attempt in range(self.retries + 1):
            try:
                r = self._session.post(
                    f"{self.base_url}/v1/chat/completions", json=body, timeout=self.timeout
                )
                if r.status_code >= 500:
                    raise self._requests.HTTPError(f"{r.status_code}: {r.text[:300]}")
                r.raise_for_status()
                return _parse_chat_response(r.json())
            except (self._requests.ConnectionError, self._requests.HTTPError) as exc:
                last_exc = exc
                status = getattr(getattr(exc, "response", None), "status_code", None)
                if status is not None and status < 500:
                    raise  # a 4xx is a bad request; retrying will not help
                if attempt < self.retries:
                    time.sleep(5 * (attempt + 1))
        assert last_exc is not None
        raise last_exc


def _parse_chat_response(payload: Mapping[str, Any]) -> ChatResult:
    choice = (payload.get("choices") or [{}])[0]
    message = choice.get("message") or {}
    usage = payload.get("usage") or {}
    timings = payload.get("timings") or {}
    return ChatResult(
        content=message.get("content"),
        reasoning=message.get("reasoning_content"),
        finish_reason=choice.get("finish_reason"),
        prompt_tokens=usage.get("prompt_tokens"),
        completion_tokens=usage.get("completion_tokens"),
        tokens_per_second=timings.get("predicted_per_second"),
    )


# --------------------------------------------------------------------------------------------
# Running
# --------------------------------------------------------------------------------------------


def select_indices(n_rows: int, limit: int | None, seed: int) -> list[int]:
    """All rows, or a reproducible random sample of `limit` rows (same seed = same rows)."""
    indices = list(range(n_rows))
    if limit is None or limit >= n_rows:
        return indices
    return sorted(random.Random(seed).sample(indices, limit))


def evaluate_item(
    row: Mapping[str, Any],
    idx: int,
    chat: Callable[[dict[str, Any]], ChatResult],
    *,
    request_kwargs: Mapping[str, Any],
    max_image_side: int,
) -> dict[str, Any]:
    record: dict[str, Any] = {"idx": idx, "has_error": to_bool(row["has_error"])}
    for key in METADATA_FIELDS:
        value = row.get(key)
        if value is not None and not isinstance(value, str | int | float | bool):
            value = str(value)
        record[key] = value
    start = time.perf_counter()
    try:
        image_url = encode_image(row["image"], max_side=max_image_side)
        result = chat(build_request(image_url, **request_kwargs))
    except Exception as exc:  # record any failure and keep going; resume retries it
        record.update(
            pred_error=None,
            failure=f"{type(exc).__name__}: {exc}"[:500],
            seconds=round(time.perf_counter() - start, 2),
        )
        return record
    record.update(
        pred_error=parse_detection(result.content),
        failure=None,
        finish_reason=result.finish_reason,
        content=result.content,
        reasoning_chars=len(result.reasoning) if result.reasoning else 0,
        prompt_tokens=result.prompt_tokens,
        completion_tokens=result.completion_tokens,
        tokens_per_second=result.tokens_per_second,
        seconds=round(time.perf_counter() - start, 2),
    )
    return record


def load_records(results_path: Path) -> dict[int, dict[str, Any]]:
    """Latest record per item. A later line for the same idx replaces an earlier one."""
    records: dict[int, dict[str, Any]] = {}
    if not results_path.exists():
        return records
    with results_path.open(encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                rec = json.loads(line)
                records[int(rec["idx"])] = rec
    return records


def run_items(
    rows: Sequence[Mapping[str, Any]],
    indices: Sequence[int],
    chat: Callable[[dict[str, Any]], ChatResult],
    results_path: Path,
    *,
    request_kwargs: Mapping[str, Any],
    max_image_side: int,
    workers: int = 1,
    log: Callable[[str], None] = print,
) -> dict[int, dict[str, Any]]:
    """Evaluate every index not already done (failed items are retried). Returns all records."""
    existing = load_records(results_path)
    todo = [i for i in indices if i not in existing or existing[i].get("failure")]
    if len(todo) < len(indices):
        log(f"Resuming: {len(indices) - len(todo)} of {len(indices)} items already done.")
    if not todo:
        return existing

    results_path.parent.mkdir(parents=True, exist_ok=True)
    started = time.perf_counter()
    done = 0
    pending: set[Future] = set()
    queue: Iterator[int] = iter(todo)
    with results_path.open("a", encoding="utf-8") as fh, ThreadPoolExecutor(workers) as pool:

        def submit_next() -> bool:
            idx = next(queue, None)
            if idx is None:
                return False
            row = rows[idx]  # read rows on this thread only; keeps dataset access single-threaded
            pending.add(
                pool.submit(
                    evaluate_item,
                    row,
                    idx,
                    chat,
                    request_kwargs=request_kwargs,
                    max_image_side=max_image_side,
                )
            )
            return True

        for _ in range(max(1, workers) * 2):
            if not submit_next():
                break
        while pending:
            finished, _ = wait(pending, return_when=FIRST_COMPLETED)
            for fut in finished:
                pending.discard(fut)
                rec = fut.result()
                existing[rec["idx"]] = rec
                fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
                fh.flush()
                done += 1
                elapsed = time.perf_counter() - started
                eta_min = elapsed / done * (len(todo) - done) / 60
                verdict = "FAILED" if rec.get("failure") else f"pred={rec['pred_error']}"
                log(
                    f"[{done}/{len(todo)}] item {rec['idx']}: gold={int(rec['has_error'])} "
                    f"{verdict} ({rec.get('seconds')}s, ETA {eta_min:.0f} min)"
                )
                submit_next()
    return existing


# --------------------------------------------------------------------------------------------
# Scoring
# --------------------------------------------------------------------------------------------


def _ratio(num: float, den: float) -> float | None:
    return num / den if den else None


def compute_metrics(records: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Detection metrics. "Positive" = the solution has a real error.

    Strict scoring: an item with no usable verdict (bad format or failed request) counts as
    wrong. That keeps a model from looking better by refusing to answer hard items.
    """
    n = len(records)
    positives = sum(1 for r in records if r["has_error"])
    negatives = n - positives
    tp = sum(1 for r in records if r["has_error"] and r.get("pred_error") == 1)
    tn = sum(1 for r in records if not r["has_error"] and r.get("pred_error") == 0)
    fp = sum(1 for r in records if not r["has_error"] and r.get("pred_error") == 1)
    fn = sum(1 for r in records if r["has_error"] and r.get("pred_error") == 0)
    no_verdict = sum(1 for r in records if r.get("pred_error") not in (0, 1))
    failed = sum(1 for r in records if r.get("failure"))

    recall = _ratio(tp, positives)  # share of real errors caught
    specificity = _ratio(tn, negatives)  # share of harmless changes correctly passed
    precision = _ratio(tp, tp + fp)  # when it says "error", how often it is right
    f1 = (
        2 * precision * recall / (precision + recall)
        if precision is not None and recall is not None and (precision + recall) > 0
        else None
    )
    balanced = None
    if recall is not None and specificity is not None:
        balanced = (recall + specificity) / 2
    majority_label = 1 if positives >= negatives else 0
    return {
        "n": n,
        "has_error_count": positives,
        "no_error_count": negatives,
        "tp": tp,
        "tn": tn,
        "fp": fp,
        "fn": fn,
        "no_verdict": no_verdict,
        "failed_requests": failed,
        "accuracy": _ratio(tp + tn, n),
        "balanced_accuracy": balanced,
        "recall": recall,
        "specificity": specificity,
        "precision": precision,
        "f1": f1,
        "majority_label": majority_label,
        "majority_baseline_accuracy": _ratio(max(positives, negatives), n),
    }


def breakdown(records: Sequence[Mapping[str, Any]], field: str) -> dict[str, dict[str, Any]]:
    groups: dict[str, list[Mapping[str, Any]]] = {}
    for r in records:
        groups.setdefault(str(r.get(field)), []).append(r)
    return {key: compute_metrics(group) for key, group in sorted(groups.items())}


def summarize(records: Sequence[Mapping[str, Any]], config: Mapping[str, Any]) -> dict[str, Any]:
    answered = [r for r in records if not r.get("failure")]
    seconds = [r["seconds"] for r in answered if r.get("seconds") is not None]
    tps = [r["tokens_per_second"] for r in answered if r.get("tokens_per_second")]
    truncated = sum(1 for r in answered if r.get("finish_reason") == "length")
    return {
        "config": dict(config),
        "overall": compute_metrics(records),
        "by": {field: breakdown(records, field) for field in BREAKDOWN_FIELDS},
        "speed": {
            "mean_seconds_per_item": round(sum(seconds) / len(seconds), 2) if seconds else None,
            "mean_generation_tokens_per_second": round(sum(tps) / len(tps), 1) if tps else None,
            "hit_max_tokens": truncated,
        },
    }


def _pct(value: float | None) -> str:
    return "n/a" if value is None else f"{100 * value:.1f}%"


def render_markdown(summary: Mapping[str, Any]) -> str:
    cfg, m, speed = summary["config"], summary["overall"], summary["speed"]
    lines = [
        "# FERMAT error-detection baseline",
        "",
        f"- Model: `{cfg.get('model')}` at {cfg.get('base_url')}",
        f"- Thinking: {'on' if cfg.get('thinking') else 'off'}; items: {m['n']} "
        f"(limit={cfg.get('limit')}, item seed={cfg.get('seed')}, "
        f"sampling seed={cfg.get('sampling_seed')}); dataset: {cfg.get('dataset')}",
        f"- Finished: {cfg.get('finished_at')}",
        "",
        "## Overall",
        "",
        "| Metric | Value | Meaning |",
        "|---|---|---|",
        f"| Balanced accuracy | {_pct(m['balanced_accuracy'])} | Average of the two rows below. "
        "50% = no better than always giving the same answer. |",
        f"| Recall | {_pct(m['recall'])} | Real errors it caught |",
        f"| Specificity | {_pct(m['specificity'])} | Harmless changes it correctly passed |",
        f'| Precision | {_pct(m["precision"])} | When it said "error", how often it was right |',
        f"| F1 | {_pct(m['f1'])} | Balance of precision and recall |",
        f"| Accuracy | {_pct(m['accuracy'])} | Share of items it got right |",
        f'| Always-"{"error" if m["majority_label"] else "no error"}" accuracy '
        f"| {_pct(m['majority_baseline_accuracy'])} "
        "| What a model that never looks at the work would score |",
        "",
        f"Items: {m['has_error_count']} with a real error, {m['no_error_count']} without. "
        f"No usable verdict: {m['no_verdict']} (failed requests: {m['failed_requests']}); "
        "these count as wrong.",
        "",
        f"Speed: {speed['mean_seconds_per_item']} s per item, "
        f"{speed['mean_generation_tokens_per_second']} generated tokens/s; "
        f"{speed['hit_max_tokens']} answers were cut off at max_tokens.",
        "",
    ]
    for field, groups in summary["by"].items():
        lines += [
            f"## By {field}",
            "",
            "| Value | n | Balanced acc. | Recall | Specificity | No verdict |",
            "|---|---|---|---|---|---|",
        ]
        for key, g in groups.items():
            lines.append(
                f"| {key} | {g['n']} | {_pct(g['balanced_accuracy'])} | {_pct(g['recall'])} "
                f"| {_pct(g['specificity'])} | {g['no_verdict']} |"
            )
        lines.append("")
    lines.append(
        "Small groups (n under ~30) swing a lot from run to run; do not read much into them."
    )
    return "\n".join(lines) + "\n"


def write_summary(out_dir: Path, records: Sequence[Mapping[str, Any]], config: Mapping) -> str:
    summary = summarize(records, config)
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    md = render_markdown(summary)
    (out_dir / "summary.md").write_text(md, encoding="utf-8")
    return md


# --------------------------------------------------------------------------------------------
# Dataset
# --------------------------------------------------------------------------------------------


def load_fermat(dataset: str, split: str | None, revision: str | None):
    """Load FERMAT from the Hugging Face Hub (or a local copy). Needs accepted terms + token."""
    try:
        from datasets import load_dataset

        ds = load_dataset(dataset, revision=revision)
    except Exception as exc:
        raise SystemExit(
            f"Could not load {dataset}: {exc}\n\nFERMAT is gated. Accept its terms at "
            f"https://huggingface.co/datasets/{DATASET_ID} while logged in, then run "
            "`hf auth login` (or export HF_TOKEN) on this machine and retry."
        ) from exc
    if split:
        table = ds[split]
    elif len(ds) == 1:
        table = next(iter(ds.values()))
    else:
        raise SystemExit(f"{dataset} has splits {list(ds)}; choose one with --split.")
    missing = {"image", "has_error"} - set(table.column_names)
    if missing:
        raise SystemExit(
            f"{dataset} is missing column(s) {sorted(missing)}; found {table.column_names}. "
            "The dataset layout may have changed; update METADATA_FIELDS/evaluate_item."
        )
    return table


# --------------------------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------------------------


def _check_identity(out_dir: Path, config: Mapping[str, Any]) -> None:
    path = out_dir / "run_config.json"
    if not path.exists():
        return
    old = json.loads(path.read_text(encoding="utf-8"))
    diffs = [k for k in RUN_IDENTITY_KEYS if old.get(k) != config.get(k)]
    if diffs:
        raise SystemExit(
            f"{out_dir} holds a run with different settings ({', '.join(diffs)}). "
            "Use a new --out directory so results are not mixed."
        )


def cmd_run(args: argparse.Namespace) -> int:
    thinking = args.thinking == "on"
    sampling = SAMPLING[thinking]
    if args.temperature is not None:
        sampling = replace(sampling, temperature=args.temperature)
    max_tokens = args.max_tokens or DEFAULT_MAX_TOKENS[thinking]
    budget = args.thinking_budget if thinking else None
    sampling_seed = args.seed if args.sampling_seed is None else args.sampling_seed

    client = ChatClient(args.base_url, timeout=args.timeout)
    if not client.health():
        print(
            f"No healthy server at {args.base_url}. Start it with "
            "`.\\ml\\serving\\start_server.ps1` and wait for /health to return ok.",
            file=sys.stderr,
        )
        return 1
    info = client.model_info()
    model = args.model or info.get("id") or "default"
    inputs = (info.get("architecture") or {}).get("input_modalities")
    if inputs is not None and "image" not in inputs:
        print(
            f"The server's model ({model}) does not accept images: was it started with --mmproj?",
            file=sys.stderr,
        )
        return 1

    out_dir = args.out or DEFAULT_OUT_ROOT / (
        datetime.now(UTC).strftime("%Y%m%d-%H%M%S") + f"-thinking-{args.thinking}"
    )
    out_dir.mkdir(parents=True, exist_ok=True)
    config: dict[str, Any] = {
        "dataset": args.dataset,
        "split": args.split,
        "revision": args.revision,
        "limit": args.limit,
        "seed": args.seed,
        "sampling_seed": sampling_seed,
        "thinking": thinking,
        "max_tokens": max_tokens,
        "thinking_budget": budget,
        "max_image_side": args.max_image_side,
        "temperature": sampling.temperature,
        "sampling": asdict(sampling),
        "model": model,
        "base_url": args.base_url,
        "workers": args.workers,
    }
    _check_identity(out_dir, config)
    (out_dir / "run_config.json").write_text(json.dumps(config, indent=2), encoding="utf-8")

    table = load_fermat(args.dataset, args.split, args.revision)
    indices = select_indices(len(table), args.limit, args.seed)
    print(f"Evaluating {len(indices)} of {len(table)} items with {model}; writing to {out_dir}")

    records = run_items(
        table,
        indices,
        client.chat,
        out_dir / "results.jsonl",
        request_kwargs={
            "model": model,
            "thinking": thinking,
            "max_tokens": max_tokens,
            "thinking_budget": budget,
            "seed": sampling_seed,
            "sampling": sampling,
        },
        max_image_side=args.max_image_side,
        workers=args.workers,
    )
    selected = [records[i] for i in indices if i in records]
    config["finished_at"] = datetime.now(UTC).isoformat(timespec="seconds")
    print()
    print(write_summary(out_dir, selected, config))
    failed = sum(1 for r in selected if r.get("failure"))
    if failed:
        print(f"{failed} requests failed. Run the same command again to retry only those.")
    return 0


def cmd_summarize(args: argparse.Namespace) -> int:
    config = json.loads((args.out / "run_config.json").read_text(encoding="utf-8"))
    records = list(load_records(args.out / "results.jsonl").values())
    print(write_summary(args.out, records, config))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m skill_assessment.eval.fermat",
        description="FERMAT handwritten-math error-detection baseline against a local LLM server.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    run = sub.add_parser("run", help="evaluate the served model (resumes if --out exists)")
    run.add_argument(
        "--base-url",
        default=os.environ.get("LLM_BASE_URL", DEFAULT_BASE_URL),
        help="server URL (env LLM_BASE_URL; default %(default)s)",
    )
    run.add_argument("--model", help="model name to send (default: whatever the server reports)")
    run.add_argument("--dataset", default=DATASET_ID, help="HF dataset id or local path")
    run.add_argument("--split", help="dataset split (default: the only split)")
    run.add_argument("--revision", help="dataset commit to pin, for exact reruns")
    run.add_argument("--limit", type=int, help="evaluate a random sample of this many items")
    run.add_argument("--seed", type=int, default=0, help="which items --limit picks (default 0)")
    run.add_argument(
        "--sampling-seed",
        type=int,
        help="model sampling seed (default: --seed); vary it to see run-to-run noise",
    )
    run.add_argument("--thinking", choices=["off", "on"], default="off")
    run.add_argument("--max-tokens", type=int, help="answer length cap (default 2048 / 12288)")
    run.add_argument(
        "--thinking-budget",
        type=int,
        default=DEFAULT_THINKING_BUDGET,
        help="max thinking tokens before the model must answer; -1 = no cap (default %(default)s)",
    )
    run.add_argument("--temperature", type=float, help="override Qwen's recommended temperature")
    run.add_argument("--max-image-side", type=int, default=1536, help="pixels (default 1536)")
    run.add_argument(
        "--workers",
        type=int,
        default=1,
        help="concurrent requests; match the server's --parallel (default 1)",
    )
    run.add_argument("--timeout", type=float, default=1800.0, help="seconds per request")
    run.add_argument("--out", type=Path, help="run directory (default outputs/fermat/<time>-...)")
    run.set_defaults(func=cmd_run)

    summ = sub.add_parser("summarize", help="rebuild summary.md/json from a run directory")
    summ.add_argument("--out", type=Path, required=True)
    summ.set_defaults(func=cmd_summarize)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
