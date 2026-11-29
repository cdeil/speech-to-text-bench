# Choosing speech recognition for learning apps

For a school app, begin with **push-to-talk and a visible transcript the learner can correct**. Try the platform's on-device recognizer first in a native app. For one controllable implementation across web, iOS and Android, try MediaPipe with Parakeet. For an offline desktop tutor, Whisper Large v3 Turbo is the strongest of the five tested configurations on the bench’s short recordings. Turbo reproduced six of seven spoken English answers and only two of six German ones, making a separate German acceptance test essential. The November 29, 2026 bench contains synthetic and adult speech. It cannot tell a teacher how well any model recognizes a child. ([Measurements](../site/data/runs.json) · [Corpus and credits](../research/corpus.md) · [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/audio/audio_transcriber/index))

## Native services save app space when a language is installed

On Apple devices, use `SpeechAnalyzer` with `SpeechTranscriber`, check the installed locale, and request missing assets before the lesson. The Mac reported support for US English, German, French and Spanish, with **only US English installed**. On seven spoken English fixtures, Apple’s local recognizer reproduced four complete answers and returned empty text on silence. It distinguished “fifteen” from “fifty” but changed “the Moon reflects sunlight” to “the moon is like sunlight.” That error changes the substance of a science answer. This was a Mac run. Physical iPhone and iPad performance remains unmeasured. ([Apple Speech](https://developer.apple.com/videos/play/wwdc2025/277/) · [Locale inventory](../research/probes/2026-11-29-apple-locales.json) · [Apple transcripts](../research/probes/2026-11-29-apple-transcripts.json))

On Android 12 and later, explicitly create the on-device `SpeechRecognizer` after checking availability. On Android 13 and later, query language support and request missing packs. Google’s ML Kit Basic and Advanced modes list all four target languages. Basic labels German, French and Spanish beta, and Advanced requires selected hardware. These **proprietary, system-managed recognizers** can keep the model out of the app download. Inventory each school device, prepare its languages online, then test a lesson in airplane mode. ([Android API](https://developer.android.com/reference/android/speech/SpeechRecognizer) · [ML Kit language and device tables](https://developers.google.com/ml-kit/genai/speech-recognition/android))

## A web app can supply its own offline recognizer

Browser Web Speech can use a remote service by default. Check for `processLocally`, query each requested locale, and offer installation when the pack is downloadable. A fresh desktop Chrome 158 profile reported all four locale packs as downloadable. Playwright WebKit exposed recognition without a local-only switch, and Firefox 159 exposed neither. A page can instead cache a pinned model and runtime. MediaPipe exposes Parakeet through JavaScript, Kotlin and Swift, and its INT8 bundle is **615 MB** before runtime files. NVIDIA’s CC BY 4.0 model requires attribution. For a smaller download, whisper.cpp supports WebAssembly and native mobile and lists multilingual Tiny at 75 MiB. Each runtime and export needs its own speed and accuracy test. ([Web Speech specification](https://webaudio.github.io/web-speech-api/#dom-speechrecognition-processlocally) · [Platform checks](../research_notes/Speech%20recognition%20for%20learning/platforms.md) · [Parakeet LiteRT bundle](https://huggingface.co/litert-community/parakeet-tdt-0.6b-v3/tree/cd95f7bb97fd0757ab1bd6d5eff513cfcd7a2a10) · [whisper.cpp](https://github.com/ggml-org/whisper.cpp#memory-usage))

On the same Mac, the Parakeet INT8 browser run in Firefox matched 9 of 25 spoken clips and ran at 1.01× real time. It also transcribed a selected local file with networking disabled after loading. The 41 MB Whisper Tiny q8 weights in Chrome gave a smaller first download and 0.58× real time, with 2 of 25 complete spoken answers matched. Both use the same audio as the workstation bench. [Firefox Parakeet results](../research/probes/2026-11-29-parakeet-firefox.json) · [Chrome Whisper results](../research/probes/2026-11-29-whisper-tiny-web.json)

## The fastest recognizer and the most faithful serve different needs

Five MLX configurations heard the same **26 clips, totaling 38.36 seconds** on an Apple M5 Pro. A whole-answer match allows documented equivalents such as “15” for “fifteen.” Word error rate (WER) uses the 80 spoken reference words. Timings below start after the complete audio is available. Model loading took another 0.44–1.32 seconds with files already downloaded. ([Method](../research/method.md) · [Raw transcripts and timings](../site/data/runs.json))

| Recognizer | Whole answers | WER | Median decode | Local bundle |
| --- | ---: | ---: | ---: | ---: |
| Whisper Large v3 Turbo | 13/25 | 32.5% | 191 ms | 1,619 MB |
| Parakeet TDT v3 | 10/25 | 42.5% | 25 ms | 2,509 MB |
| Qwen3-ASR 0.6B, 4-bit | 6/25 | 46.3% | 52 ms | 713 MB |
| Whisper Base | 4/25 | 73.8% | 54 ms | 148 MB |
| Whisper Tiny | 3/25 | 66.3% | 49 ms | 79 MB |

Turbo matched five of six Spanish answers. All five recognizers missed a complete match on each French fixture. Turbo invented “Thank you.” on digital silence, Qwen returned “The.”, and the other three returned empty text. For a game, count wrong directions, missed commands and activations on background speech. For a tutor, preserve exactly what the student said, including a mathematically wrong answer. Display partial recognition as feedback and act on the finalized transcript. ([Raw transcripts](../site/data/runs.json) · [Scoring](../site/metrics.js) · [Speech Commands evaluation design](https://arxiv.org/abs/1804.03209))

## Child speech needs its own acceptance test

Twenty-four fixtures use eSpeak NG, one contains an adult saying “seven,” and one is two seconds of digital silence. For English science tutoring, MyST contains spontaneous exchanges between schoolchildren and a virtual tutor. German kidsTALC offers naturally produced child speech and paired orthographic and phonetic transcripts under restricted research terms. Using an entirely different English evaluation of over 2,300 children, DrivenData reports **17% WER** for its Pasketti word model. That result offers a child-specific comparison for future tests. ([MyST study](https://aclanthology.org/2024.lrec-main.1052/) · [kidsTALC study](https://www.isca-archive.org/interspeech_2022/rumberg22_interspeech.html) · [Pasketti model card](https://huggingface.co/drivendata/pasketti-word) · [Corpus access terms and French/Spanish leads](../research_notes/Speech%20recognition%20for%20learning/child-speech.md))

## Conclusion

Before enabling automatic grading, evaluate permissioned English and German recordings from the intended ages on the actual tablets, keeping each evaluation speaker out of development data. Include whispered answers, self-corrections, wrong answers and other people speaking. Record the final words, the app’s resulting action, and elapsed time from end of speech to feedback. When a child says “five” to “two plus two,” the recognizer should return “five.” The tutor can then ask how the child counted. ([Evaluation method](../research/method.md))
