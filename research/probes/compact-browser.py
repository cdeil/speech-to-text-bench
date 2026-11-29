# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.65.2"]
# ///
"""Transcribe all served fixtures using the clip inspector's Whisper Tiny button.

With make preview running, use:
  uv run --script research/probes/compact-browser.py > compact-browser.json
"""

import hashlib
import json
import platform
import subprocess
from datetime import date
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = "http://127.0.0.1:5320/"
corpus = json.loads((ROOT / "site/data/corpus.json").read_text())
rows = []
requests = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page()
    page.context.on("request", lambda r: requests.append((r.method, r.url)))
    page.goto(BASE)
    page.wait_for_selector("#results tr")
    assert all(url.startswith(BASE) for _, url in requests)
    for clip in corpus:
        page.select_option("#lang", clip["lang"])
        page.select_option("#category", clip["category"])
        page.select_option("#clip", clip["id"])
        page.locator("#compact-start").click()
        page.wait_for_function(
            "!document.querySelector('#compact-start').disabled", timeout=180000
        )
        message = page.locator("#compact-status").inner_text()
        parts = message.split(" · ", 2)
        if len(parts) != 3 or parts[0] != clip["id"]:
            raise RuntimeError(f"{clip['id']}: {message}")
        audio = ROOT / "site" / clip["audio"]
        assert hashlib.sha256(audio.read_bytes()).hexdigest() == clip["sha256"]
        rows.append(
            {
                "clip": clip["id"],
                "audioSha256": clip["sha256"],
                "transcript": "" if parts[2] == "(no words)" else parts[2],
                "seconds": float(parts[1].removesuffix(" s")),
            }
        )
    assert all(method in ("GET", "HEAD", "OPTIONS") for method, _ in requests)
    browser_version = browser.version
    browser.close()
print(
    json.dumps(
        {
            "date": date.today().isoformat(),
            "browser": "Chrome " + browser_version,
            "platform": platform.platform(),
            "hardware": subprocess.check_output(
                ["sysctl", "-n", "machdep.cpu.brand_string"], text=True
            ).strip(),
            "model": "onnx-community/whisper-tiny",
            "revision": "ff4177021cc41f7db950912b73ea4fdf7d01d8e7",
            "runtime": "Transformers.js 3.7.2, WASM, one thread, q8",
            "timing": "Per-utterance inference time as shown in the UI, in seconds rounded to 0.01, excluding setup and PCM conversion.",
            "results": rows,
        },
        ensure_ascii=False,
        indent=2,
    )
)
