# Reading the results

All six models heard the same independent 16 kHz mono clips on an Apple M5 Pro. The run manifest records the model revision, MLX and mlx-audio versions, audio and PCM hashes, first transcript, per-clip inference time, and model load, memory and file-size measurements. Whisper and Nemotron Unified ASR received the language code. Qwen3-ASR received the language name. Nemotron used BF16 weights and one full-context offline decode per clip. Parakeet v3 decoded automatically. None received a lesson question, a grammar, a list of expected answers, or the reference transcript. This compares the recorded configurations. A language hint can matter on a one-word answer.

## What the scores mean

| Chart | Calculation | Interpretation |
| --- | --- | --- |
| Word error rate (WER) | Sum of word insertions, substitutions and deletions divided by total reference words on spoken clips | Lower is better. A score can exceed 100%. Longer answers contribute more words. |
| Whole-answer match | Spoken clips matching the entire reference or an explicitly accepted alternative divided by spoken clips | Higher is better. A faithful transcript of a learner’s wrong answer earns full credit. |
| Speech on silence | Silence controls with a nonempty trimmed transcript divided by silence controls | Counts even a punctuation-only output. The single control uses an English locale hint for Whisper, Nemotron and Qwen3-ASR. |
| Real-time factor (RTF) | Total measured inference seconds divided by total audio seconds on selected clips, including silence | 0.1× means one second of computation per ten seconds of input. |
| Model size | Bytes for the exact local model bundle, including required sidecar files | The run manifest also lists bytes of weights alone. Chart units are decimal MB. |
| Model load | Elapsed model initialization in a fresh process with locally cached files | Includes neither a fresh download nor microphone setup. |
| Peak RSS | Peak resident set of the measured process on macOS | The MLX allocator peak is reported separately in the data. Unified memory and allocator measurements can overlap. |

For WER we apply Unicode NFKC, locale-aware lowercase, normalize apostrophes, and tokenize letters, marks and digits. Accents are preserved. “15” and “fifteen” differ in WER. For whole-answer match the item can accept “15” explicitly. We normalize spacing, case, typographic apostrophes, Unicode minus signs and terminal sentence punctuation. Interior punctuation, units and arithmetic signs remain significant. Listen to the file when punctuation or number formatting explains a score. Silence has its own denominator. The English adult recording is included in the default comparison.

## Scope of the evidence

This is a small regression set of mostly synthetic clips, one adult recording and a silence control. Report the denominator with a percentage. There is one inference pass per clip, including first-use costs on the first clip. Audio decoding and model load are outside the per-clip timer. The timing measures complete prerecorded utterances. Live start-of-speech, partial-result latency, end-of-speech delay, battery use and physical phone RAM need separate device measurements.

A classroom study needs recordings from multiple appropriately consented children, with speaker-separated evaluation and results broken out by age, language, task and recording condition. Unintended activations require representative negative speech and noise as well as silence. The short tests here can reveal problems worth investigating before such a study. [Child-speech evidence](../research_notes/Speech%20recognition%20for%20learning/child-speech.md) · [Corpus and credits](./corpus.md) · [Full inference results](../site/data/runs.json)

## Repeating a clip in the browser

The clip inspector can run quantized multilingual Whisper Tiny on the selected recording in a web worker. It fetches about 41 MB of ONNX weights plus tokenizer and runtime files after a click, resamples to 16 kHz, supplies the selected language and measures inference after model loading. The browser uses Transformers.js 3.7.2 with a single WASM thread. This quantization and runtime differ from the MLX leaderboard. [Pinned ONNX export](https://huggingface.co/onnx-community/whisper-tiny/tree/ff4177021cc41f7db950912b73ea4fdf7d01d8e7) · [Transformers.js](https://github.com/huggingface/transformers.js)

On Chrome 158 on the M5 Pro this browser configuration matched 2/25 spoken clips and returned “you” on silence. It made 89 lexical edits on 80 reference words. [First takes and timings](probes/2026-11-29-whisper-tiny-web.json) · [Browser reproducer](probes/compact-browser.py)
