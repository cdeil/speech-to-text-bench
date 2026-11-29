# Local speech recognition models

## Which checkpoints can recognize all four languages?

### Takeaway

English and German have priority in this bench, followed by French and Spanish. Multilingual Whisper, Parakeet TDT v3 and Qwen3-ASR cover all four in one checkpoint. [Whisper language tokens](https://github.com/openai/whisper/blob/main/whisper/tokenizer.py) · [Parakeet](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) · [Qwen3-ASR](https://huggingface.co/Qwen/Qwen3-ASR-0.6B)

### Cited findings

- Whisper Tiny has 39 million parameters, Base 74 million and Large v3 Turbo 809 million. Turbo reduces the 32-layer decoder of Large v3 to four layers. Use the multilingual checkpoints for this corpus. The `.en` variants specialize in English. [OpenAI model table](https://github.com/openai/whisper#available-models-and-languages) · [Turbo model card](https://huggingface.co/openai/whisper-large-v3-turbo)
- NVIDIA's 0.6B Parakeet v3 recognizes 25 European languages, including all four in the bench. Its FastConformer encoder and token-and-duration transducer decode transcripts and timestamps. NVIDIA identifies public training sources including its Granary dataset and NeMo ASR Set 3.0. Both NVIDIA and the MLX export label the weights CC BY 4.0. Apps that redistribute the weights should retain attribution. [NVIDIA model card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) · [MLX conversion](https://huggingface.co/mlx-community/parakeet-tdt-0.6b-v3) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- The tested Qwen3-ASR 0.6B uses the MLX Community 4-bit conversion. The original Qwen weights and converted artifact are Apache-2.0. Training covered 30 languages and included noisy speech and songs. [Qwen model card](https://huggingface.co/Qwen/Qwen3-ASR-0.6B) · [Pinned MLX conversion](https://huggingface.co/mlx-community/Qwen3-ASR-0.6B-4bit/tree/313d850181767edf09f00a9c289becca70e58cd0)
- Whisper packaging deserves an artifact-specific notice. OpenAI's source repository describes its code and weights as MIT. The official Hugging Face Tiny and Base releases and the two MLX conversions selected here label their artifacts Apache-2.0. The official Turbo card specifies MIT. [OpenAI license statement](https://github.com/openai/whisper#license) · [Tiny conversion](https://huggingface.co/mlx-community/whisper-tiny-asr-fp16) · [Base conversion](https://huggingface.co/mlx-community/whisper-base-asr-fp16) · [Turbo card](https://huggingface.co/openai/whisper-large-v3-turbo)

### Inferences

A learning app that already knows the exercise language can supply that hint to Whisper or Qwen3-ASR without revealing the expected answer. Whisper accepts a language code. Qwen takes the full language name in English. Parakeet v3 infers the language from the recording. A one-word answer gives it little context for that decision. [Decoder configuration](../../scripts/transcribe.py)

### Gaps

The original Whisper training corpus and speaker-level consent records are unavailable in the cited release. Neither training-set scale nor continental language coverage establishes accuracy on children, learner accents or classroom microphones. [Whisper model card](https://github.com/openai/whisper/blob/main/model-card.md)

## What do the local runs establish?

### Takeaway

Whisper Large v3 Turbo preserved 13 of 25 spoken answers under the bench's published accepted spellings. Parakeet preserved ten and had the shortest total decode time. Nemotron preserved nine and had the lowest median decode time (20.3 ms). Its first decode took 698 ms. Turbo and Qwen each emitted words on the digital-silence control. [Raw runs and per-clip hashes](../../site/data/runs.json) · [Answer scoring](../../site/metrics.js)

### Cited findings

| Model | Accepted spoken answers | Lexical WER | Bundle, MB | Peak process RSS, MB | Cached load, s | Median decode, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whisper Large v3 Turbo | 13/25 | 32.5% | 1,618.6 | 1,784.3 | 0.56 | 191.1 |
| Parakeet TDT v3 | 10/25 | 42.5% | 2,509.0 | 2,235.2 | 0.89 | 24.7 |
| Nemotron Unified ASR 0.6B, BF16 | 9/25 | 37.5% | 1,253.9 | 2,507.4 | 0.96 | 20.3 |
| Qwen3-ASR 0.6B, 4-bit | 6/25 | 46.3% | 712.8 | 888.6 | 0.55 | 51.9 |
| Whisper Base | 4/25 | 73.8% | 148.1 | 308.2 | 0.44 | 53.6 |
| Whisper Tiny | 3/25 | 66.3% | 78.8 | 256.0 | 1.32 | 48.7 |

The six models each received the same 26 clips as 16 kHz mono PCM in a fresh process on an M5 Pro. WER uses the spoken fixtures' 80 reference words. The accepted-answer score also allows documented variants such as digits for spelled numbers. Timings include the first decode, feature extraction and recognition. They exclude model download, file decoding, recording time and end-of-speech detection. Bundle and RSS figures use decimal MB. The JSON records the MLX allocator peak separately. [Corpus](../../site/data/corpus.json) · [Measurements](../../site/data/runs.json) · [Scoring](../../site/metrics.js)

### Inferences

A tutor should preserve a student's wrong answer for the learning app to evaluate. On the Spanish arithmetic fixture, Turbo transcribed the deliberately wrong answer as “Cinco.” while Qwen wrote “Sin co.” On silence, Turbo wrote “Thank you.” and Qwen wrote “The.” A grader that accepts any nonempty response would award both silence trials a turn. [Reference fixtures](../../site/data/corpus.json) · [First transcripts](../../site/data/runs.json)

### Gaps

Most clips are short, clean, synthetic prompts. The benchmark has one human adult recording and a silence control. Live endpoint latency, partial stability, power use, and spoken input from children need separate measurement. [Corpus provenance](../../site/data/corpus.json)

## Which smaller or newer options merit a device trial?

### Takeaway

For a phone or a browser, distinguish a downloadable checkpoint from the runtime that executes it. The November 29, 2026 shortlist includes per-language mobile packs, a WASM-capable Whisper implementation and newer multilingual streaming models. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) · [Moonshine catalog](https://github.com/moonshine-ai/moonshine/blob/main/docs/models/available-models.md) · [Nemotron Unified](https://huggingface.co/nvidia/nemotron-labs-unified-asr-0.6b)

### Cited findings

- **whisper.cpp** runs locally on iOS, Android and WebAssembly. For its own format the project lists a 75 MiB Tiny model with approximately 273 MB of working memory, and 142 MiB / 388 MB for Base. Quantization changes the download and memory trade-off. [Runtime targets and memory table](https://github.com/ggml-org/whisper.cpp)
- **Moonshine Voice** ships MIT-licensed streaming checkpoints for English, German and Spanish, with 34M Tiny and 123M Small models. Its release catalog has no French checkpoint. Some older non-English offline checkpoints have a noncommercial Community license. The toolkit offers native iOS and Android entry points. [Model and license matrix](https://github.com/moonshine-ai/moonshine/blob/main/docs/models/available-models.md) · [Native toolkit](https://github.com/moonshine-ai/moonshine/blob/main/docs/index.md)
- **Vosk** offers lightweight, per-language packs for English, German, French and Spanish. The catalog reports per-pack download size, licenses and benchmark datasets. This allows a mobile app to download only its selected language. [Vosk model catalog](https://alphacephei.com/vosk/models)
- **NVIDIA Nemotron Labs Unified ASR 0.6B** documents offline and streaming inference over 25 European languages including EN/DE/FR/ES. Its October 27, 2026 release lists OpenMDW-1.1 terms and an algorithmic latency floor of 160 ms in streaming mode. Device compute, endpoint detection and interface updates add to that floor. [Model, latency regimes and license](https://huggingface.co/nvidia/nemotron-labs-unified-asr-0.6b)
- **Qwen3-ASR** 0.6B and 1.7B support all four languages. **Reson8 Rumble-2-Flash**, released November 18, 2026, is a 0.5B derivative under Apache-2.0 with explicit digit, filler and repetition controls. A tutor testing whether a student self-corrects should enable verbatim output and retain the undecorated transcript. [Qwen3-ASR](https://huggingface.co/Qwen/Qwen3-ASR-0.6B) · [Rumble release](https://huggingface.co/blog/rumble-2-flash) · [Rumble controls and benchmark](https://huggingface.co/Reson8/Rumble-2-Flash)

### Inferences

For “left” and “right,” measure whether the game moves correctly, including how often it acts on silence. For an open explanation, preserve the full turn, interruptions and negation. A forced vocabulary can hide the very mistakes an exercise should reveal. [Rumble output controls](https://huggingface.co/Reson8/Rumble-2-Flash) · [Corpus controls](../../site/data/corpus.json)

### Gaps

Device-specific speed and energy data for these alternatives on the target phones has yet to be measured here. The desktop MLX times, Moonshine's per-language evaluation panels, and Rumble's H200 throughput cover different workloads. [Moonshine evaluation method](https://github.com/moonshine-ai/moonshine/blob/main/docs/models/available-models.md) · [Rumble evaluation hardware](https://huggingface.co/Reson8/Rumble-2-Flash)
