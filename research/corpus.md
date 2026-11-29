# What is in the listening test?

The 26 short recordings cover four languages and total 38.36 seconds. Twenty-four use original scripts spoken by eSpeak NG, one is a recorded human adult, and one contains digital silence. Each clip is a 16 kHz mono, 16-bit lossless FLAC. Together they occupy 768,908 bytes. Each model receives the same files. [Manifest with transcripts, durations and hashes](../site/data/corpus.json)

| Input | English | German | French | Spanish |
| --- | ---: | ---: | ---: | ---: |
| Original synthetic speech | 6 | 6 | 6 | 6 |
| Recorded adult, isolated digit | 1 | 0 | 0 | 0 |
| Silence, with English selected | 1 | 0 | 0 | 0 |

Each language has a pair of confusable numbers, an intentionally wrong arithmetic answer, a spoken time, a science answer beginning with a negation, and a movement command. For example, the German learner answers *Fünf* to *Was ist zwei plus zwei?* A faithful recognizer returns *fünf* or *5*. Returning *vier* changes what the learner said. The question in the manifest gives the reader context and is never part of the audio. [Original scripts](../scripts/build_corpus.py)

The `reference` is the expected spoken transcript. `accept` lists additional equivalent renderings of the complete answer, such as *15* for *Fifteen.* Explicit variants support the answer-match measure. Lexical word error rate uses the reference and can penalize numeral formatting. The two-second control contains exactly 32,000 zero-valued samples and has an empty reference. A text response to that control is recorded separately. [Corpus manifest](../site/data/corpus.json)

These samples expose integration errors, language confusion, erased negation, number substitutions and some false transcripts on silence. Every synthetic utterance uses a language-specific eSpeak base voice, 155 words per minute and pitch 48. The one human digit lasts 0.640 seconds. No child, classroom noise, microphone recording from a phone or spontaneous student hesitation occurs in this release. Use a held-out child-speech evaluation to estimate real learner accuracy. [Child-speech evaluation evidence](../research_notes/Speech%20recognition%20for%20learning/child-speech.md)

## Audio provenance and redistribution

- **Twenty-four synthetic recordings and one silence file.** The benchmark authors wrote the prompts and created these small fixtures under the repository's MIT license. eSpeak NG 1.52.0 synthesized formant voices locally. No third-party speaker recordings or model weights were used to generate these files. The engine's software license is GPL-3.0-or-later. The benchmark stores its generated waveforms. [Project license](../LICENSE) · [eSpeak NG 1.52.0](https://github.com/espeak-ng/espeak-ng/tree/1.52.0)
- **Human English digit.** Sören Becker, Johanna Vielhaben, Marcel Ackermann, Klaus-Robert Müller, Sebastian Lapuschkin and Wojciech Samek created AudioMNIST. The source file is `data/01/7_01_0.wav` at revision `630d7dab4c040882834de6fa21baf9a60372accd`. Their metadata lists speaker 01 as age 30 with a German accent. We resampled this recording from 48 kHz mono to 16 kHz mono and encoded it losslessly as FLAC. The original WAV's SHA-256 is `349bf12df1736c8d19a8beb0ac03d630dda77bd43cd1e972ba18ca3c68029b3a`. The upstream repository includes the data and applies its MIT notice, © 2018 soerenab. A copy of that notice is distributed beside the clip. [Original audio](https://github.com/soerenab/AudioMNIST/blob/630d7dab4c040882834de6fa21baf9a60372accd/data/01/7_01_0.wav) · [Author-provided metadata](https://github.com/soerenab/AudioMNIST/blob/630d7dab4c040882834de6fa21baf9a60372accd/data/audioMNIST_meta.txt) · [AudioMNIST paper](https://doi.org/10.1016/j.jfranklin.2023.11.038) · [Bundled upstream license](../site/audio/AudioMNIST-LICENSE.txt)

## Reproduce the audio

Install Python 3, eSpeak NG and FFmpeg (including ffprobe). Run from the repository root. The release used eSpeak NG 1.52.0 and FFmpeg 9.1. The script fetches only the pinned 48 kHz human WAV on a cache miss, verifies its SHA-256, renders the original scripts, encodes all files, and derives every duration from the number of PCM frames. The source cache defaults to `~/data/speech-to-text-bench`. Override `SPEECH_TO_TEXT_BENCH_DATA` for another location. [Generator](../scripts/build_corpus.py)

```sh
python3 scripts/build_corpus.py
```

A second local run re-created all 26 released files byte for byte. The decoded sample counts matched the manifest. Each speech file contained a nonzero signal, and the silence file decoded entirely to zero. Different synthesizer dictionaries or encoder versions can produce different bytes. Compare the release SHA-256 fields before combining results. [Release hashes](../site/data/corpus.json)

## An installed Mac recognizer on the English fixtures

Apple's local SpeechTranscriber processed all eight English files on a 24 GiB M5 Pro running macOS 27.2.1. Four of the seven spoken answers matched the reference or an allowed rendering. It returned *15.*, *50.*, *Quarter past three.* and the human *Seven.* correctly. For the spoken wrong arithmetic answer *Five.* it returned *I...*. It also changed *reflects sunlight* to *is like sunlight* and *at the red gate* to *after the round gate*. The silence control produced an empty transcript. End-to-end wall time per clip ranged from 37 to 171 ms, including a fresh analyzer per file. These are file-based measurements on a Mac with the en-US asset already installed. [Raw transcripts and timings](probes/2026-11-29-apple-transcripts.json) · [Swift reproducer](probes/AppleSpeechTranscribe.swift) · [Apple SpeechAnalyzer](https://developer.apple.com/documentation/speech/speechanalyzer)

To repeat on Apple silicon, run from the repository root with a macOS 26+ SDK and an installed en-US SpeechTranscriber asset. The probe checks the local inventory and each input checksum, then prints its complete JSON result. All input comes from the bundled files.

```sh
scratch="${SPEECH_TO_TEXT_BENCH_DATA:-$HOME/data/speech-to-text-bench}/tasks/apple-speech"
mkdir -p "$scratch"
xcrun swiftc -O -target arm64-apple-macos26 -module-cache-path "$scratch/swift-cache" \
  research/probes/AppleSpeechTranscribe.swift -o "$scratch/recognize"
"$scratch/recognize" site
```
