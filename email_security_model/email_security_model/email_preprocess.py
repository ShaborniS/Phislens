"""
email_preprocess.py — text cleaning, tokenisation and prediction for the ML Phil email model (v6).
Written by the training notebook and copied into the saved model folder, so training,
evaluation and the website backend all use exactly the same code.
Labels: 0 = LEGITIMATE, 1 = SPAM, 2 = PHISHING
"""
import html
import json
import re
import unicodedata
from pathlib import Path

LABELS = ["LEGITIMATE", "SPAM", "PHISHING"]
ID2LABEL = {i: l for i, l in enumerate(LABELS)}
LABEL2ID = {l: i for i, l in enumerate(LABELS)}

MAX_INPUT_CHARS = 100_000
CLEAN_HEAD_CHARS = 15_000
CLEAN_TAIL_CHARS = 5_000
SOURCE_ARTIFACT_TOKENS = ["escapenumber", "escapelong"]   # dataset placeholders, not meaning

_SCRIPT = re.compile(r"(?is)<(script|style|head)[^>]*>.*?</\1>")
_BREAK = re.compile(r"(?i)<\s*(br|/p|/div|/tr|/li|/h\d)\s*/?>")
_TAG = re.compile(r"(?s)<[^>]{1,2000}>")
URL_RE = re.compile(r"(?i)\b(?:https?://|www\.)[^\s<>\"'()\[\]{}]+")
_EMAIL = re.compile(r"(?i)\b[\w.+-]+@[\w-]+(?:\.[\w-]+)*\b")   # TLD optional: also catches placeholders like "user@pot"
_LONGNUM = re.compile(r"\b\d{5,}\b")
_ZW = re.compile(r"[​-‏⁠﻿­]")
_ARTIFACT = re.compile(r"(?i)\b(" + "|".join(SOURCE_ARTIFACT_TOKENS) + r")\b")
_SPACES = re.compile(r"[ \t\r\f\v]+")
_BLANKS = re.compile(r"\n\s*\n+")


def url_host(u):
    h = re.sub(r"(?i)^(https?://)?", "", u)
    h = re.split(r"[/?#]", h, maxsplit=1)[0]
    h = h.split("@")[-1].split(":")[0].lower().strip(".")
    return h[:80] or "unknown"


def clean_text(text):
    """Strip HTML, keep URL hosts (signal), drop URL paths, addresses and long numbers (noise)."""
    if text is None:
        return ""
    s = str(text)
    if s.lower() in {"nan", "none", "null"}:
        return ""
    s = unicodedata.normalize("NFKC", s)
    s = _ZW.sub("", s)
    if "<" in s and ">" in s:
        s = _SCRIPT.sub(" ", s)
        s = _BREAK.sub("\n", s)
        s = _TAG.sub(" ", s)
    s = html.unescape(s)
    s = URL_RE.sub(lambda m: f" [url] {url_host(m.group(0))} ", s)
    s = _EMAIL.sub(" [email] ", s)
    s = _LONGNUM.sub(" [num] ", s)
    s = _ARTIFACT.sub(" ", s)
    s = _SPACES.sub(" ", s)
    s = _BLANKS.sub("\n", s)
    s = "\n".join(line.strip() for line in s.split("\n")).strip()
    if len(s) > CLEAN_HEAD_CHARS + CLEAN_TAIL_CHARS:
        s = s[:CLEAN_HEAD_CHARS] + "\n...\n" + s[-CLEAN_TAIL_CHARS:]
    return s


def build_text(subject, body):
    """The one canonical model input string."""
    subj = clean_text(subject).replace("\n", " ")[:300]
    return f"subject: {subj or '(none)'}\nbody: {clean_text(body)}"


_SPECIAL = {}


def _special_template(tokenizer):
    key = id(tokenizer)
    if key not in _SPECIAL:
        t = tokenizer("", add_special_tokens=True)["input_ids"]
        _SPECIAL[key] = (list(t[:1]), list(t[1:])) if len(t) >= 2 else ([], list(t))
    return _SPECIAL[key]


def encode(tokenizer, text, max_len, tail_tokens):
    """Head + tail truncation: keeps the start and the end of long emails."""
    prefix, suffix = _special_template(tokenizer)
    ids = tokenizer(text, add_special_tokens=False, truncation=False, verbose=False)["input_ids"]
    budget = max_len - len(prefix) - len(suffix)
    truncated = len(ids) > budget
    if truncated:
        tail = max(0, min(tail_tokens, budget // 2))
        ids = ids[: budget - tail] + (ids[-tail:] if tail else [])
    ids = prefix + ids + suffix
    return {"input_ids": ids, "attention_mask": [1] * len(ids), "truncated": truncated}


def decide(probs, phishing_threshold, uncertain_below):
    """PHISHING if p(phishing) >= threshold or it is the top class, else top class.
    Verdict UNCERTAIN when the top probability is below `uncertain_below`."""
    p = [float(x) for x in probs]
    top = max(range(3), key=lambda i: p[i])
    label = 2 if (p[2] >= phishing_threshold or top == 2) else top
    verdict = LABELS[label] if max(p) >= uncertain_below else "UNCERTAIN"
    return label, verdict


class ModelNotReady(RuntimeError):
    pass


class EmailClassifier:
    """Loads the saved model folder. Refuses to start if anything is missing or wrong."""

    def __init__(self, model_dir, device=None):
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        d = Path(model_dir)
        missing = [f for f in ("config.json", "inference_config.json") if not (d / f).exists()]
        if not any((d / w).exists() for w in ("model.safetensors", "pytorch_model.bin")):
            missing.append("model weights")
        if missing:
            raise ModelNotReady(f"model folder incomplete, missing: {missing}")
        self.cfg = json.loads((d / "inference_config.json").read_text())
        self.tok = AutoTokenizer.from_pretrained(d, local_files_only=True)
        self.model = AutoModelForSequenceClassification.from_pretrained(d, local_files_only=True)
        got = {int(k): v for k, v in self.model.config.id2label.items()}
        if self.model.config.num_labels != 3 or got != ID2LABEL:
            raise ModelNotReady(f"label map mismatch: {got}")
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device).eval()
        self._torch = torch

    def probs_batch(self, texts, batch_size=64):
        """texts = strings from build_text(). Returns (list of [p_legit, p_spam, p_phish], truncated flags)."""
        torch = self._torch
        enc = [encode(self.tok, t, self.cfg["max_length"], self.cfg["tail_tokens"]) for t in texts]
        trunc = [e.pop("truncated") for e in enc]
        order = sorted(range(len(enc)), key=lambda i: len(enc[i]["input_ids"]))
        out = [None] * len(enc)
        for s in range(0, len(order), batch_size):
            idx = order[s:s + batch_size]
            batch = self.tok.pad([enc[i] for i in idx], return_tensors="pt")
            batch = {k: v.to(self.device) for k, v in batch.items()}
            with torch.inference_mode():
                logits = self.model(**batch).logits.float()
            probs = torch.softmax(logits / self.cfg["temperature"], dim=-1).cpu().tolist()
            for i, row in zip(idx, probs):
                out[i] = row
        return out, trunc

    def predict(self, subject="", body=""):
        if not (str(subject or "").strip() or str(body or "").strip()):
            raise ValueError("empty email")
        if len(str(subject or "")) + len(str(body or "")) > MAX_INPUT_CHARS:
            raise ValueError(f"email longer than {MAX_INPUT_CHARS} characters")
        (p,), (truncated,) = self.probs_batch([build_text(subject, body)])
        label, verdict = decide(p, self.cfg["phishing_threshold"], self.cfg["uncertain_below"])
        return {
            "prediction": LABELS[label],
            "verdict": verdict,
            "confidence": round(p[label], 4),
            "probabilities": {LABELS[i]: round(p[i], 4) for i in range(3)},
            "truncated": truncated,
            "note": "Temperature-scaled model probability. Advisory only: a low phishing score is not a safety guarantee.",
        }
