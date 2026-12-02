"""Tests for the FERMAT baseline. Synthetic data only: no network, no GPU, no real images."""

from __future__ import annotations

import base64
import io
import json

import pytest
from PIL import Image

from skill_assessment.eval import fermat
from skill_assessment.eval.fermat import (
    SAMPLING,
    ChatResult,
    build_request,
    compute_metrics,
    encode_image,
    load_records,
    parse_detection,
    parse_reasoning,
    render_markdown,
    run_items,
    select_indices,
    summarize,
    to_bool,
)

# ---- parsing -------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("**Reasoning:** The sign flips in line 2.\n\n**Error:** 1", 1),
        ("**Reasoning:** All steps check out.\n**Error:** 0", 0),
        ("Error: 1", 1),
        ("**Error**: 0", 0),
        ("**ERROR:** 1", 1),
        # The verdict is the last match; an earlier mention in the reasoning does not count.
        ("**Reasoning:** I first thought Error: 1 but it is fine.\n**Error:** 0", 0),
        # A number that merely starts with 0/1 is not a verdict.
        ("**Reasoning:** Error: 1/2 was copied as 2/1.", None),
        ("Error: 10 apples", None),
        ("The answer looks wrong.", None),
        ("", None),
        (None, None),
    ],
)
def test_parse_detection(text, expected):
    assert parse_detection(text) == expected


def test_parse_reasoning():
    text = "**Reasoning:** Dropped a negative sign.\n\n**Error:** 1"
    assert parse_reasoning(text) == "Dropped a negative sign."
    assert parse_reasoning("**Error:** 1") is None


@pytest.mark.parametrize(
    ("value", "expected"),
    [(True, True), (False, False), (1, True), (0, False), ("True", True), ("false", False)],
)
def test_to_bool(value, expected):
    assert to_bool(value) is expected


def test_to_bool_rejects_garbage():
    with pytest.raises(ValueError):
        to_bool("maybe")


# ---- images and requests -------------------------------------------------------------------


def _decode(data_url: str) -> Image.Image:
    assert data_url.startswith("data:image/jpeg;base64,")
    return Image.open(io.BytesIO(base64.b64decode(data_url.split(",", 1)[1])))


def test_encode_image_shrinks_large_photos():
    img = Image.new("RGB", (4000, 3000), "white")
    out = _decode(encode_image(img, max_side=1536))
    assert max(out.size) == 1536
    assert out.size == (1536, 1152)  # aspect ratio kept


def test_encode_image_keeps_small_images_and_converts_mode():
    img = Image.new("RGBA", (800, 600), (255, 255, 255, 0))
    assert _decode(encode_image(img, max_side=1536)).size == (800, 600)


def test_encode_image_accepts_undecoded_dataset_cells():
    buf = io.BytesIO()
    Image.new("L", (300, 200), 128).save(buf, format="PNG")
    out = _decode(encode_image({"bytes": buf.getvalue(), "path": None}))
    assert out.size == (300, 200)


def test_encode_image_rejects_unknown_types():
    with pytest.raises(TypeError):
        encode_image(12345)


def test_build_request_thinking_off():
    body = build_request(
        "data:image/jpeg;base64,AAAA",
        model="m",
        thinking=False,
        max_tokens=2048,
        thinking_budget=8192,
        seed=7,
        sampling=SAMPLING[False],
    )
    assert body["chat_template_kwargs"] == {"enable_thinking": False}
    assert "reasoning_budget_tokens" not in body  # budget only applies when thinking
    assert body["temperature"] == 0.7 and body["presence_penalty"] == 1.5
    assert body["seed"] == 7 and body["max_tokens"] == 2048
    user = body["messages"][1]["content"]
    assert user[0]["type"] == "text" and "**Error:** <0 or 1>" in user[0]["text"]
    assert user[1] == {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,AAAA"}}


def test_build_request_thinking_on_sets_budget():
    body = build_request(
        "x",
        model="m",
        thinking=True,
        max_tokens=12288,
        thinking_budget=4096,
        seed=0,
        sampling=SAMPLING[True],
    )
    assert body["chat_template_kwargs"] == {"enable_thinking": True}
    assert body["reasoning_budget_tokens"] == 4096
    assert body["temperature"] == 1.0


def test_parse_chat_response_reads_llama_server_fields():
    payload = {
        "choices": [
            {
                "finish_reason": "stop",
                "message": {"content": "**Error:** 1", "reasoning_content": "hmm"},
            }
        ],
        "usage": {"prompt_tokens": 1500, "completion_tokens": 40},
        "timings": {"predicted_per_second": 61.5},
    }
    result = fermat._parse_chat_response(payload)
    assert result == ChatResult("**Error:** 1", "hmm", "stop", 1500, 40, 61.5)


# ---- metrics ---------------------------------------------------------------------------------


def _rec(has_error: bool, pred, **extra):
    return {"has_error": has_error, "pred_error": pred, **extra}


def test_compute_metrics_counts_and_rates():
    records = (
        [_rec(True, 1)] * 6  # tp
        + [_rec(True, 0)] * 2  # fn
        + [_rec(True, None)] * 2  # no verdict on a real error -> counts as wrong
        + [_rec(False, 0)] * 3  # tn
        + [_rec(False, 1)] * 1  # fp
        + [_rec(False, None, failure="ConnectionError")] * 1
    )
    m = compute_metrics(records)
    assert (m["tp"], m["fn"], m["tn"], m["fp"]) == (6, 2, 3, 1)
    assert m["n"] == 15 and m["has_error_count"] == 10 and m["no_error_count"] == 5
    assert m["no_verdict"] == 3 and m["failed_requests"] == 1
    assert m["recall"] == pytest.approx(6 / 10)
    assert m["specificity"] == pytest.approx(3 / 5)
    assert m["balanced_accuracy"] == pytest.approx(0.6)
    assert m["precision"] == pytest.approx(6 / 7)
    assert m["f1"] == pytest.approx(2 * (6 / 7) * 0.6 / (6 / 7 + 0.6))
    assert m["accuracy"] == pytest.approx(9 / 15)
    assert m["majority_label"] == 1
    assert m["majority_baseline_accuracy"] == pytest.approx(10 / 15)


def test_always_error_model_gets_high_accuracy_but_chance_balanced_accuracy():
    """The trap the summary warns about: an "always error" model on an imbalanced set."""
    records = [_rec(True, 1)] * 85 + [_rec(False, 1)] * 15
    m = compute_metrics(records)
    assert m["accuracy"] == pytest.approx(0.85)
    assert m["balanced_accuracy"] == pytest.approx(0.5)
    assert m["specificity"] == 0


def test_compute_metrics_handles_empty_and_one_class():
    assert compute_metrics([])["accuracy"] is None
    m = compute_metrics([_rec(True, 1), _rec(True, 1)])
    assert m["specificity"] is None and m["balanced_accuracy"] is None
    assert m["recall"] == 1


def test_summarize_breaks_down_by_metadata():
    records = [
        _rec(True, 1, grade="c07", domain_code="A", handwriting_style=True, image_quality=True),
        _rec(False, 1, grade="c07", domain_code="A", handwriting_style=False, image_quality=True),
        _rec(True, 0, grade="c12", domain_code="C", handwriting_style=True, image_quality=False),
    ]
    summary = summarize(records, {"model": "m"})
    assert summary["overall"]["n"] == 3
    assert set(summary["by"]["grade"]) == {"c07", "c12"}
    assert summary["by"]["grade"]["c07"]["n"] == 2
    assert set(summary["by"]["handwriting_style"]) == {"True", "False"}
    md = render_markdown(summary)
    assert "Balanced accuracy" in md and "## By grade" in md and "| c12 | 1 |" in md


# ---- sampling and the run loop ---------------------------------------------------------------


def test_select_indices_is_reproducible():
    assert select_indices(10, None, 0) == list(range(10))
    assert select_indices(10, 50, 0) == list(range(10))
    a = select_indices(1000, 25, seed=3)
    assert a == select_indices(1000, 25, seed=3)
    assert a == sorted(a) and len(set(a)) == 25
    assert a != select_indices(1000, 25, seed=4)


def _rows(n: int):
    return [
        {
            "image": Image.new("RGB", (64, 48), "white"),
            "has_error": i % 3 != 0,
            "grade": f"c{7 + i % 6:02d}",
            "domain_code": "ALG",
            "subdomain_code": "ALG1",
            "handwriting_style": True,
            "image_quality": i % 2 == 0,
            "rotation": 0,
            "annot_id": "should-not-be-copied",
        }
        for i in range(n)
    ]


REQUEST_KWARGS = {
    "model": "m",
    "thinking": False,
    "max_tokens": 64,
    "thinking_budget": None,
    "seed": 0,
    "sampling": SAMPLING[False],
}


def test_run_items_writes_resumable_results(tmp_path):
    rows = _rows(6)
    calls: list[int] = []

    def chat(body):
        calls.append(1)
        assert body["messages"][1]["content"][1]["image_url"]["url"].startswith("data:image/")
        return ChatResult("**Reasoning:** ok\n**Error:** 1", None, "stop", 100, 10, 50.0)

    out = tmp_path / "results.jsonl"
    records = run_items(
        rows,
        [0, 2, 4],
        chat,
        out,
        request_kwargs=REQUEST_KWARGS,
        max_image_side=32,
        log=lambda _: None,
    )
    assert sorted(records) == [0, 2, 4] and len(calls) == 3
    rec = records[2]
    assert rec["pred_error"] == 1 and rec["has_error"] is True and rec["failure"] is None
    assert rec["grade"] == "c09" and "annot_id" not in rec and "image" not in rec

    # Second run over a larger set: only the new items are sent to the server.
    records = run_items(
        rows,
        [0, 1, 2, 4],
        chat,
        out,
        request_kwargs=REQUEST_KWARGS,
        max_image_side=32,
        log=lambda _: None,
    )
    assert len(calls) == 4 and sorted(records) == [0, 1, 2, 4]
    assert len(out.read_text().splitlines()) == 4


def test_run_items_records_failures_and_retries_them(tmp_path):
    rows = _rows(3)
    out = tmp_path / "results.jsonl"

    def broken(body):
        raise ConnectionError("server went away")

    records = run_items(
        rows,
        [0, 1],
        broken,
        out,
        request_kwargs=REQUEST_KWARGS,
        max_image_side=32,
        log=lambda _: None,
    )
    assert all(r["failure"].startswith("ConnectionError") for r in records.values())
    assert all(r["pred_error"] is None for r in records.values())

    def ok(body):
        return ChatResult("**Error:** 0", None, "stop", 1, 1, None)

    records = run_items(
        rows, [0, 1], ok, out, request_kwargs=REQUEST_KWARGS, max_image_side=32, log=lambda _: None
    )
    assert all(r["failure"] is None and r["pred_error"] == 0 for r in records.values())
    assert all(r["failure"] is None for r in load_records(out).values())  # latest line wins


def test_run_items_with_parallel_workers(tmp_path):
    rows = _rows(10)

    def chat(body):
        return ChatResult("**Error:** 1", None, "stop", 1, 1, None)

    records = run_items(
        rows,
        list(range(10)),
        chat,
        tmp_path / "r.jsonl",
        request_kwargs=REQUEST_KWARGS,
        max_image_side=32,
        workers=3,
        log=lambda _: None,
    )
    assert sorted(records) == list(range(10))


# ---- CLI end to end (server and dataset faked) -----------------------------------------------


class FakeClient:
    def __init__(self, base_url, timeout=0):
        self.base_url = base_url

    def health(self):
        return True

    def model_info(self):
        return {"id": "qwen3.6-35b-a3b", "architecture": {"input_modalities": ["text", "image"]}}

    def chat(self, body):
        return ChatResult("**Reasoning:** x\n**Error:** 1", "", "stop", 10, 5, 40.0)


def test_cli_run_and_summarize(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(fermat, "ChatClient", FakeClient)
    monkeypatch.setattr(fermat, "load_fermat", lambda *a: _rows(12))
    out = tmp_path / "run"

    assert fermat.main(["run", "--limit", "5", "--out", str(out)]) == 0
    config = json.loads((out / "run_config.json").read_text())
    assert config["model"] == "qwen3.6-35b-a3b" and config["thinking"] is False
    assert len((out / "results.jsonl").read_text().splitlines()) == 5
    summary = json.loads((out / "summary.json").read_text())
    assert summary["overall"]["n"] == 5
    assert "Always-" in (out / "summary.md").read_text()

    assert fermat.main(["summarize", "--out", str(out)]) == 0
    assert "FERMAT error-detection baseline" in capsys.readouterr().out

    # Reusing the directory with different settings is refused, so results never mix.
    with pytest.raises(SystemExit, match="different settings"):
        fermat.main(["run", "--limit", "5", "--thinking", "on", "--out", str(out)])


def test_cli_refuses_text_only_server(tmp_path, monkeypatch):
    class TextOnly(FakeClient):
        def model_info(self):
            return {"id": "m", "architecture": {"input_modalities": ["text"]}}

    monkeypatch.setattr(fermat, "ChatClient", TextOnly)
    assert fermat.main(["run", "--out", str(tmp_path / "r")]) == 1


def test_cli_reports_missing_server(tmp_path, monkeypatch):
    class Down(FakeClient):
        def health(self):
            return False

    monkeypatch.setattr(fermat, "ChatClient", Down)
    assert fermat.main(["run", "--out", str(tmp_path / "r")]) == 1


def test_cli_sampling_seed_is_separate_from_item_seed(tmp_path, monkeypatch):
    sent: list[int] = []

    class Recording(FakeClient):
        def chat(self, body):
            sent.append(body["seed"])
            return super().chat(body)

    monkeypatch.setattr(fermat, "ChatClient", Recording)
    monkeypatch.setattr(fermat, "load_fermat", lambda *a: _rows(12))
    out_a, out_b = tmp_path / "a", tmp_path / "b"
    assert fermat.main(["run", "--limit", "4", "--out", str(out_a)]) == 0
    assert fermat.main(["run", "--limit", "4", "--sampling-seed", "9", "--out", str(out_b)]) == 0
    assert sent == [0] * 4 + [9] * 4

    def items(out):
        return sorted(json.loads(line)["idx"] for line in (out / "results.jsonl").open())

    assert items(out_a) == items(out_b)  # same items, different sampling
