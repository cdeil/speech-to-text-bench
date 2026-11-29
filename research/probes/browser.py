# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.65.2"]
# ///
"""Probe browser-supplied offline language status and the bench's local Parakeet interface.

Run using uv run --script research/probes/browser.py --browser chrome --transcribe.
Chrome is required for --browser chrome. For webkit or firefox install the corresponding
Playwright browser. The default only checks Web Speech API availability on localhost.
"""

import argparse
import functools
import hashlib
import json
import os
import platform
import sys
import threading
import time
from datetime import date
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

SITE = Path(__file__).resolve().parents[2] / "site"
DATA = Path(
    os.getenv("SPEECH_TO_TEXT_BENCH_DATA", "~/data/speech-to-text-bench")
).expanduser()
CAPABILITIES = """async () => {
 const cls = window.SpeechRecognition || window.webkitSpeechRecognition;
 const local = !!cls && 'processLocally' in cls.prototype;
 const result = {constructor: cls?.name ?? null, processLocally: local,
   availableMethod: typeof cls?.available === 'function', installMethod: typeof cls?.install === 'function', locales: {}};
 if (!local || !result.availableMethod) return result;
 for (const lang of ['en-US','de-DE','fr-FR','es-ES']) {
   try { result.locales[lang] = await cls.available({langs: [lang], processLocally: true}); }
   catch (err) { result.locales[lang] = {error: err.name, message: err.message}; }
 }
 return result;
}"""
OBSERVE = """window.observed = [];
window.Worker = class extends Worker {constructor(...args) {super(...args); this.addEventListener('message', ({data})=>{if (['result','failure','ready'].includes(data.type)) window.observed.push(data);});}};"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, _format, *args):
        pass


def transcribe(context, page, origin):
    corpus = json.loads((SITE / "data/corpus.json").read_text(encoding="utf8"))
    requests = []
    context.on(
        "request", lambda request: requests.append((request.method, request.url))
    )
    page.goto(origin + "/live.html")
    page.wait_for_selector("#clip option:nth-child(2)", state="attached")
    assert all(url.startswith(origin) for _, url in requests), (
        "Unexpected request before opt-in"
    )
    started = page.evaluate("performance.now()")
    if page.locator("#load").is_disabled():
        return {"unsupported": page.locator("#status").inner_text()}
    page.click("#load")
    page.wait_for_function(
        "window.observed.length > 0 || !document.querySelector('#load').hidden",
        timeout=240_000,
    )
    init = page.evaluate("window.observed.at(-1)") or {}
    if init.get("type") != "ready":
        raise RuntimeError(page.locator("#status").inner_text())
    init_ms = page.evaluate("performance.now()") - started
    records = []
    transfer_end = len(requests)
    for row in corpus:
        print(f"Recognizing {row['id']}…", file=sys.stderr, flush=True)
        page.select_option("#clip", row["id"])
        assert (
            hashlib.sha256((SITE / row["audio"]).read_bytes()).hexdigest()
            == row["sha256"]
        )
        try:
            take = recognize(page)
        except Error as error:
            if not page.is_closed():
                raise
            return {
                "loadMs": round(init_ms, 1),
                "modelCached": init["saved"],
                "records": records,
                "requestedCount": len(corpus),
                "stoppedWhile": row["id"],
                "error": str(error),
                "offlineFileReplay": None,
            }
        records.append(
            {"id": row["id"], "lang": row["lang"], "audioSha256": row["sha256"], **take}
        )
        print(json.dumps(records[-1], ensure_ascii=False), file=sys.stderr, flush=True)
    assert all(
        url.startswith((origin, "blob:")) for _, url in requests[transfer_end:]
    ), "External fetch during inference"
    assert all(method == "GET" for method, _ in requests), "Unexpected outgoing request"
    # Use the file chooser with networking disabled, including localhost; only the loaded worker can answer.
    row = next(row for row in corpus if row["lang"] == "de" and row["reference"])
    audio = SITE / row["audio"]
    assert hashlib.sha256(audio.read_bytes()).hexdigest() == row["sha256"]
    context.set_offline(True)
    page.set_input_files("#file", audio)
    offline = recognize(page)
    return {
        "loadMs": round(init_ms, 1),
        "modelCached": init["saved"],
        "records": records,
        "offlineFileReplay": {"id": row["id"], **offline},
        "externalRequestsDuringTranscription": 0,
    }


def recognize(page):
    page.evaluate("window.observed = []")
    page.click("#transcribe")
    page.wait_for_function(
        "window.observed.some(m=>m.type === 'result' || m.type === 'failure') || !document.querySelector('#load').hidden",
        timeout=90_000,
    )
    item = page.evaluate("window.observed.at(-1)") or {}
    if item.get("type") != "result":
        raise RuntimeError(item.get("message") or page.locator("#status").inner_text())
    return {
        "text": item["text"],
        "audioSeconds": round(item["duration"], 6),
        "recognitionMs": round(item["milliseconds"], 1),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--browser", choices=["chrome", "webkit", "firefox"], default="chrome"
    )
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--transcribe", action="store_true")
    action.add_argument(
        "--idle-control",
        action="store_true",
        help="Wait 36 seconds without querying speech APIs or loading any model",
    )
    args = parser.parse_args()
    root = DATA / "tasks/platforms"
    root.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(Handler, directory=SITE)
    with (
        ThreadingHTTPServer(("127.0.0.1", 0), handler) as server,
        sync_playwright() as pw,
    ):
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = {"chrome": pw.chromium, "webkit": pw.webkit, "firefox": pw.firefox}[
            args.browser
        ]
        options = {"channel": "chrome"} if args.browser == "chrome" else {}
        instance = browser.launch(
            headless=True, downloads_path=root, timeout=360_000, **options
        )
        context = instance.new_context()
        try:
            context.add_init_script(OBSERVE)
            page = context.new_page()
            page.on(
                "console",
                lambda m: (
                    print(m.text[:350], file=sys.stderr, flush=True)
                    if m.type in ("warning", "error")
                    else None
                ),
            )
            page.on(
                "crash",
                lambda _: print("Renderer crashed", file=sys.stderr, flush=True),
            )
            origin = f"http://127.0.0.1:{server.server_port}"
            page.goto(origin + "/live.html")
            report = {
                "date": date.today().isoformat(),
                "browser": args.browser,
                "version": instance.version,
                "system": platform.platform(),
            }
            if args.idle_control:
                started = time.monotonic()
                try:
                    page.wait_for_timeout(36_000)
                    report["idleControl"] = {"status": "open"}
                except Error as error:
                    if not page.is_closed():
                        raise
                    report["idleControl"] = {
                        "status": "page closed",
                        "error": str(error),
                    }
                report["idleControl"]["secondsAfterNavigation"] = round(
                    time.monotonic() - started, 2
                )
            else:
                report["webSpeech"] = page.evaluate(CAPABILITIES)
                if args.transcribe:
                    report["parakeet"] = transcribe(context, page, origin)
            print(json.dumps(report, ensure_ascii=False, indent=2))
        finally:
            instance.close()
            server.shutdown()


if __name__ == "__main__":
    main()
