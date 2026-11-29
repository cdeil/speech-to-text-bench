# Device and browser probes

All runs on this page used a Mac with an Apple M5 Pro, 24 GiB unified memory and macOS 27.2.1 on 29 November 2026. Tests used local files or capability queries. No microphone permission was requested.

## OS-managed recognizers

- [Apple language inventory](2026-11-29-apple-locales.json) records both supported and installed locales. EN-US, DE-DE, FR-FR and ES-ES had equivalents in SpeechTranscriber and DictationTranscriber. Only EN-US was installed. [Swift inventory source](AppleSpeechLocales.swift)
- [Apple transcription](2026-11-29-apple-transcripts.json) records the results of the installed English SpeechTranscriber on local files. [Swift transcription source](AppleSpeechTranscribe.swift)
- [Browser language inventory](2026-11-29-browser-locales.json) records strict-local availability in fresh headless browser profiles. Chrome 158 reported all four language packs as downloadable. Playwright WebKit 27.2 exposed a recognition constructor without the local-only API. Firefox 159 exposed no constructor. Queries covered neither installation nor recognition accuracy. The WebKit test used the Playwright build on macOS. [Python probe](browser.py) · [Web Speech specification](https://webaudio.github.io/web-speech-api/#dom-speechrecognition-processlocally)

Run the inventory commands from the repository root. The Apple inventory requires a recent Apple SDK with SpeechAnalyzer. Chrome must be installed for the Chrome probe. To install the matching Playwright Firefox and WebKit builds, use the same pinned Playwright release as the probe.

```sh
swift research/probes/AppleSpeechLocales.swift
uv run --script research/probes/browser.py --browser chrome
uvx --from playwright==1.65.2 playwright install firefox webkit
uv run --script research/probes/browser.py --browser firefox
uv run --script research/probes/browser.py --browser webkit
```

## Parakeet running in a web worker

The [browser lab](../../site/live.html) runs NVIDIA Parakeet TDT 0.6B v3 locally via MediaPipe Tasks Audio 1.2.3. The INT8 5-second stateful bundle is 614,588,752 bytes, SHA-256 `66c5a74cf6c2c1d2b990901f6cece5bb53e3214dbceafa0989900a6f0eeb3504`. The module, loader and WASM runtime add 22,378,889 uncompressed bytes. These are asset sizes, not peak memory. The demo fetches weights from Hugging Face and the SDK from jsDelivr after the user clicks Load. It can cache weights for later sessions. Unloading terminates the worker; the separate delete control removes its saved model. [Pinned model files](https://huggingface.co/litert-community/parakeet-tdt-0.6b-v3/tree/cd95f7bb97fd0757ab1bd6d5eff513cfcd7a2a10) · [Pinned JS distribution](https://www.npmjs.com/package/@mediapipe/tasks-audio/v/1.2.3) · [Google MediaPipe Audio Transcriber](https://developers.google.com/edge/mediapipe/solutions/audio/audio_transcriber/index)

```sh
uv run --script research/probes/browser.py --browser firefox --transcribe
uv run --script research/probes/browser.py --browser chrome --transcribe
uv run --script research/probes/browser.py --browser chrome --idle-control
```

The runner serves the bench on loopback and uses a fresh browser profile. It plays no reference audio to an external service. The same UI used by a visitor decodes each complete clip to 16 kHz mono floating-point PCM, then calls the CPU recognizer with end-of-stream set. Model calls receive no reference transcript, language hint or answer grammar. Recognition time begins before the model call and ends when the full text returns. It excludes asset loading, file decoding, the user's speaking time and the pause needed to detect the end of a live answer. Short-answer errors, empty text and punctuation are preserved. The input hash identifies the original compressed bytes. [Source and request assertions](browser.py) · [Local worker code](../../site/live.js)

The probe checks that the demo makes only same-origin requests before opt-in and no external fetch during transcription. After the corpus, it disables the browser context's networking and selects a previously tested German fixture through the local file chooser. This checks an already loaded recognizer with no network. A fresh offline navigation and mobile memory/latency still need separate measurements.

**Measured results.** Firefox 159 completed all 26 fixtures and a local-file replay with the network disabled. Loading from a fresh profile took 14.78 s on this connection. The median recognition time over the 25 spoken clips was 1.549 s. Seven spoken clips yielded empty text; the two-second silent control also yielded empty text within the browser timer’s resolution. A human recording of “seven” yielded “Seven,”. German “Vierzehn” yielded “4 sin” both before and after disabling networking. [Firefox transcripts and timings](2026-11-29-parakeet-firefox.json)

**Chrome diagnostic.** Chrome 158 completed the first 12 fixtures in the recorded run. The page closed while the probe waited for the thirteenth result, about 30 s after browser launch. Another run starting with French completed that same fixture. The automation reported a closed target, with no renderer-crash event. An idle control reproduced this tab closure about 30 seconds after launch, before any model load, transcription or Web Speech query. The browser process later exited normally during cleanup. The cause in that automation environment remains unknown. Use the Firefox run for a full Parakeet comparison. [Chrome partial run](2026-11-29-parakeet-chrome.json)

## Smaller model in the clip inspector

The main clip inspector also runs multilingual Whisper Tiny q8 locally, using Transformers.js 3.7.2 with one WASM thread. The corresponding 26-record run covers the same audio bytes. [Whisper Tiny browser results](2026-11-29-whisper-tiny-web.json) · [Whisper Tiny reproducer](compact-browser.py)
