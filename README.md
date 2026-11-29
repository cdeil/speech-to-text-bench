# Speech-to-text bench

A local-first speech recognition bench for learning apps and games. Listen to the same short answer, see exactly what each recognizer returned, and compare recognition errors, speed, memory and download size. **English and German are the primary languages. French and Spanish are also covered.**

[Open the speech-to-text bench](https://christophdeil.com/speech-to-text-bench/).

For the other half of a spoken lesson, the **Text-to-speech bench** compares voices that read questions and game dialogue aloud. [Listen to the voices](https://christophdeil.com/text-to-speech-bench/) · [Browse the companion repository](https://github.com/cdeil/text-to-speech-bench)

## Start here

- **Choosing a runtime?** The [field guide](reports/Speech%20recognition%20for%20learning.md) covers one model across web/iOS/Android, platform-managed speech SDKs, and smaller language-specific models. The [platform inventory](research_notes/Speech%20recognition%20for%20learning/platforms.md) distinguishes documented availability from local trials.
- **Choosing a model?** Use the static site's comparison chart and clip inspector. Filter by language and task, switch between word error rate and whole-answer match, and inspect individual mistakes against the audio. [Model findings](research_notes/Speech%20recognition%20for%20learning/models.md) · [Raw transcripts and timings](site/data/runs.json)
- **Testing a learner's answer?** The corpus includes confusable numbers, an intentionally wrong answer to two plus two, a spoken time, a science answer with negation, a movement command and a silence control. Preserve exactly what was said before a separate grader evaluates it. [Corpus and credits](research/corpus.md) · [Scoring rules](research/method.md)

### Run the site

With Bun, FFmpeg and prek on your PATH:

```sh
make setup
make check test build
make preview
```

Open [the local bench](http://127.0.0.1:5320/). The static build in `dist/` works under a project URL prefix. The main comparison uses checked-in audio and results. The clip inspector can run quantized Whisper Tiny in a browser worker (41 MB of weights plus runtime). A separate browser demo runs Parakeet. Both download their models only after you opt in.

### What was measured

Each of the four languages has six original short clips synthesized with eSpeak NG. The set also includes one recorded English adult digit and one English silence control, for **26 clips and 38.36 seconds of audio**. These are repeatable development fixtures. Assessing recognition of actual children requires a separately permissioned, speaker-held-out evaluation. [Child-speech evidence](research_notes/Speech%20recognition%20for%20learning/child-speech.md)

On the initial M5 Pro run, **Whisper Large v3 Turbo** had the fewest word errors (26 edits across 80 reference words) and matched 13 of 25 spoken answers. **Parakeet TDT 0.6B v3** had the lowest total decode time (0.023× real time) and matched 10. **NVIDIA Nemotron Unified ASR 0.6B (BF16)** matched 9, made 30 word edits (37.5% WER), and returned empty text on silence. Its first clip took 698 ms to decode. Across all 26, the median was 20 ms. Turbo wrote “Thank you.” and Qwen3-ASR wrote “The.” for the two seconds of silence. Those are single observations on this fixture set.

The Apple Silicon runner transcribes each clip independently. It records raw text, hashes, model revision, runtime, file size, load time, peak memory and elapsed recognition time. The site derives all comparison scores from those manifests. Native SDK availability and browser trials have their own evidence and test conditions. [Complete measurements](site/data/runs.json) · [Platform probes](research/probes)

### Reproduce the measurements

The site already includes the curated audio and transcripts. To regenerate the audio with eSpeak NG and FFmpeg, see [recording instructions and source licenses](research/corpus.md). To benchmark the pinned MLX models on Apple Silicon with FFmpeg and uv:

```sh
uv run --script scripts/transcribe.py
make test build
```

The initial inference run downloads model assets. Bulk data is kept under `SPEECH_TO_TEXT_BENCH_DATA`, which defaults to `~/data/speech-to-text-bench`. With model assets already cached, set `HF_HUB_OFFLINE=1` to repeat offline. [Inference runner and checkpoint pins](scripts/transcribe.py)

### Three deep research prompts

Each prompt can be copied into a separate research session. Each asks for current release dates, primary evidence and explicit gaps.

1. [Find deployable open speech recognizers](research/prompts/01-models.md)
2. [Verify offline browser and native speech SDKs](research/prompts/02-platforms.md)
3. [Evaluate children’s classroom answers and game commands](research/prompts/03-classroom.md)

## Licensing

The repository's original code, text and original fixtures use the [MIT license](LICENSE). The adult recording carries its [upstream notice](site/audio/AudioMNIST-LICENSE.txt). Font licenses accompany the static build. Model weights are downloaded separately and each retains its publisher's terms. [Model licenses](research_notes/Speech%20recognition%20for%20learning/models.md) · [Audio provenance](research/corpus.md)
