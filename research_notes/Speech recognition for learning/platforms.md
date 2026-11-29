# Offline speech recognition on learner devices

## Can a browser recognize a short answer locally?

### Takeaway

On 29 November 2026 a fresh desktop Chrome 158 profile exposed a local language pack for all four target locales as **downloadable**. Playwright WebKit 27.2 exposed a recognition constructor without a local-only switch. Firefox 159 exposed neither. These are capability checks on one Mac. None of the checks opened a microphone or installed an OS language pack. [Browser probes](../../research/probes/README.md)

### Cited findings

- Browser-supplied Web Speech defaults to an implementation-chosen service, which can send speech to a server. Feature-detect the *existing* `processLocally` property, set it to `true`, and query `SpeechRecognition.available({langs: [locale], processLocally: true})` per language. The specification distinguishes unavailable, downloadable, downloading and available. After an explicit install request, check again. Availability can be privacy-masked per origin. [Web Speech API](https://webaudio.github.io/web-speech-api/#dom-speechrecognition-processlocally) · [Chrome 139 release](https://developer.chrome.com/blog/new-in-chrome-139#on-device_web_speech_api)
- A web app can supply its own inference runtime and weights. MediaPipe exposes complete-clip and streaming Parakeet transcription in JavaScript, Kotlin, Swift and Python. Audio is mono PCM at 16 kHz. Its interim segments may change until the stream is finalized. The pinned INT8 LiteRT bundle includes the tokenizer, covers EN/DE/FR/ES and weighs 614,588,752 bytes. NVIDIA weights are CC BY 4.0. The browser must also load the runtime. [MediaPipe guide](https://developers.google.com/edge/mediapipe/solutions/audio/audio_transcriber/index) · [Pinned checkpoint and license](https://huggingface.co/litert-community/parakeet-tdt-0.6b-v3/tree/cd95f7bb97fd0757ab1bd6d5eff513cfcd7a2a10)
- Whisper.cpp is a second self-hostable route with WASM, CPU and native Apple/Android integrations. Its upstream table lists 75 MiB on disk and roughly 273 MB of runtime memory for unquantized Tiny. Use a multilingual checkpoint and measure short-answer accuracy before choosing the smaller download. [whisper.cpp models and platform table](https://github.com/ggml-org/whisper.cpp#memory-usage) · [OpenAI multilingual checkpoints](https://github.com/openai/whisper#available-models-and-languages)
- On the Mac, Firefox 159 ran Parakeet on all 26 fixtures and repeated a German local file with networking disabled. Median recognition took 1.549 s across 25 spoken clips. Seven of these returned empty text. The human English digit yielded “Seven,”. The measured Chrome 158 run closed its tab after 12 clips; an idle control reproduced the closure before loading the model. [Firefox raw results](../../research/probes/2026-11-29-parakeet-firefox.json) · [Chrome partial run](../../research/probes/2026-11-29-parakeet-chrome.json)

### Inferences

Use the browser-supplied path where installed languages meet the course requirements. With a pinned recognizer, ship or cache the runtime, weights and tokenizer before an offline lesson. A page that already has its engine in memory and a completely offline first navigation are two distinct deployment tests. The bench's optional browser lab accepts files and does inference in a local worker. [Try local transcription](../../site/live.html) · [Probe method and results](../../research/probes/README.md)

### Gaps

The desktop capability probes measure neither the browser-supplied recognizers' accuracy nor availability in mobile Safari, Chrome for Android or embedded WebViews. Model transfer, browser storage quota and process memory can each decide whether a school tablet can use this route. [Browser probe methods](../../research/probes/README.md)

## What can a native Apple app guarantee?

### Takeaway

On supported Apple devices, use `SpeechAnalyzer` with `SpeechTranscriber` for local transcription of live or prerecorded audio. Query an equivalent locale and the installed set on that device. `DictationTranscriber` offers an additional on-device option for short utterances. [Apple Speech framework](https://developer.apple.com/documentation/speech) · [SpeechAnalyzer introduction](https://developer.apple.com/videos/play/wwdc2025/277/)

### Cited findings

- `SpeechAnalyzer` arrived in iOS 26. The high-quality speech transcriber processes audio locally and can publish live results, including volatile text that later changes. Use `AssetInventory` to request installation when a supported locale is absent. Apple manages assets at system level, so installed state can differ across devices. [Apple WWDC session](https://developer.apple.com/videos/play/wwdc2025/277/) · [Apple asset inventory](https://developer.apple.com/documentation/speech/assetinventory) · [SpeechTranscriber](https://developer.apple.com/documentation/speech/speechtranscriber)
- `DictationTranscriber` uses local system dictation models, supports short-dictation/phrase configurations and accepts app vocabulary bias through `AnalysisContext`. With the older `SFSpeechRecognizer`, use `supportsOnDeviceRecognition` and explicitly set `requiresOnDeviceRecognition` on the request. The default recognizer can use Apple's servers. [DictationTranscriber](https://developer.apple.com/documentation/speech/dictationtranscriber) · [On-device requirement](https://developer.apple.com/documentation/speech/sfspeechrecognitionrequest/requiresondevicerecognition) · [Apple's API history](https://developer.apple.com/videos/play/wwdc2025/277/)
- In our macOS 27.2.1 inventory, both transcribers reported `en-US`, `de-DE`, `fr-FR` and `es-ES` as supported equivalents. Only `en-US` was installed at probe time. The query requested neither downloads nor microphone access. [Raw local inventory](../../research/probes/2026-11-29-apple-locales.json) · [Swift probe](../../research/probes/AppleSpeechLocales.swift)

### Inferences

A course can reserve the needed language before its first offline lesson, then confirm installation at lesson start. A quiz can use vocabulary bias for an unusual topic name, but priming with the *correct answer* can hide a learner's actual response. Show volatile text as a preview and score only after finalization. [Dictation vocabulary](https://developer.apple.com/documentation/speech/analysiscontext/contextualstrings) · [SpeechAnalyzer live results](https://developer.apple.com/videos/play/wwdc2025/277/)

### Gaps

The Mac inventory supplies no iPhone or iPad timing, pronunciation assessment or child-speech accuracy. Install size and availability should be measured on the deployment devices and locales. [Swift probe scope](../../research/probes/README.md)

## Which Android route can a classroom app rely on?

### Takeaway

On Android 12/API 31 and later, check the on-device recognition service, then create that specific recognizer. ML Kit also has on-device Basic and Advanced modes. English, German, French and Spanish appear in both published mode tables. The handset, provider and downloaded assets determine readiness. [Android recognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer) · [ML Kit device and language tables](https://developers.google.com/ml-kit/genai/speech-recognition/android#supported_languages)

### Cited findings

- The default `SpeechRecognizer` may stream audio to a remote service. `EXTRA_PREFER_OFFLINE` is an implementation-dependent preference. `isOnDeviceRecognitionAvailable` and `createOnDeviceSpeechRecognizer` select a local service on API 31+. API 33 adds `checkRecognitionSupport` with installed, pending, supported-but-needing-download and online-only language lists. `triggerModelDownload` requests assets where supported. Intent features can vary by recognizer. [Android SpeechRecognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer#createOnDeviceSpeechRecognizer(android.content.Context)) · [RecognitionSupport](https://developer.android.com/reference/android/speech/RecognitionSupport) · [RecognizerIntent](https://developer.android.com/reference/android/speech/RecognizerIntent#EXTRA_PREFER_OFFLINE)
- Google's ML Kit SDK `genai-speech-recognition:1.0.0-alpha2` documents Basic mode on API 31+ with separate language packs. German, French and Spanish Basic locales carry beta labels. Advanced mode uses an on-device GenAI model on selected recent hardware. Check `checkStatus()` and download before class. The API emits partial and final results and accepts recordings or streaming inputs. Word timing is for streaming inputs. [ML Kit Android integration and device table](https://developers.google.com/ml-kit/genai/speech-recognition/android) · [Basic and Advanced modes](https://developers.google.com/android/reference/com/google/mlkit/genai/speechrecognition/SpeechRecognizerOptions.Mode)
- For Android fleets with varied system services, MediaPipe also provides a native Kotlin recognizer for the same downloadable Parakeet bundle as the web path. An app can choose CPU execution, pin its artifacts and test the same recording across devices. [MediaPipe Android quickstart](https://developers.google.com/edge/mediapipe/solutions/audio/audio_transcriber/index) · [Model card and CPU backend](https://huggingface.co/litert-community/parakeet-tdt-0.6b-v3)

### Inferences

A brief push-to-talk interaction with a visible end, a final result and a retry suits games and short classroom answers. To assess device compatibility, test once after install, again in airplane mode after asset acquisition, and separately with the lesson microphone in the room. A partial result is useful for UI response time. The final words matter for grading or acting on a command. [Android recognition listener](https://developer.android.com/reference/android/speech/RecognitionListener) · [ML Kit result types](https://developers.google.com/ml-kit/genai/speech-recognition/android)

### Gaps

The browser bench and Mac inventory do not establish which Android school-managed devices already contain each locale or support Advanced mode. The vendor's language list and an offline test on the intended device answer different questions. [Google device requirements](https://developers.google.com/ml-kit/genai/speech-recognition/android#supported_devices)
