# /// script
# requires-python = ">=3.13,<3.14"
# dependencies = [
#   "mlx-audio==0.6.5", "mlx==0.32.4", "numpy==2.5.4", "transformers==5.22.2",
#   "scipy==1.18.1", "huggingface-hub==2.4.0",
# ]
# ///
"""Transcribe the shared corpus locally on Apple Silicon with FFmpeg and MLX.

Run `uv run --script scripts/transcribe.py` from any directory. The first run fetches
pinned model files into SPEECH_TO_TEXT_BENCH_DATA (default ~/data/speech-to-text-bench).
HF_HUB_CACHE optionally names an existing read-only Hugging Face cache.
Set HF_HUB_OFFLINE=1 after downloading the models to repeat completely offline.
"""

import datetime
import hashlib
import json
import os
import platform
import resource
import subprocess
from concurrent.futures import ProcessPoolExecutor
from importlib.metadata import version
from multiprocessing import get_context
from pathlib import Path
from time import perf_counter

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
DATA = Path(
    os.environ.get("SPEECH_TO_TEXT_BENCH_DATA", "~/data/speech-to-text-bench")
).expanduser()
MODELS = {
    "whisper-tiny": (
        "Whisper Tiny",
        "whisper",
        "mlx-community/whisper-tiny-asr-fp16",
        "77fa3f52b482ec80d086df55f893065a9baab172",
    ),
    "whisper-base": (
        "Whisper Base",
        "whisper",
        "mlx-community/whisper-base-asr-fp16",
        "52f819c9c5fa6874a2f14a97112951fc951aa253",
    ),
    "whisper-turbo": (
        "Whisper Large v3 Turbo",
        "whisper",
        "mlx-community/whisper-large-v3-turbo-asr-fp16",
        "624c19c9af5603fa73b83bce14d4aeea96156d18",
    ),
    "parakeet-v3": (
        "Parakeet TDT 0.6B v3",
        "parakeet",
        "mlx-community/parakeet-tdt-0.6b-v3",
        "ed2b7e8c15f9aaa0b5772e2efb986255eaef7e15",
    ),
    "nemotron-unified": (
        "Nemotron Unified ASR 0.6B · BF16",
        "nemotron_asr",
        "mlx-community/nemotron-labs-unified-asr-0.6b-bf16",
        "bd8075b880acf9884ea05570be5152dc81fd6833",
    ),
    "qwen3-asr": (
        "Qwen3-ASR 0.6B · 4-bit",
        "qwen3_asr",
        "mlx-community/Qwen3-ASR-0.6B-4bit",
        "313d850181767edf09f00a9c289becca70e58cd0",
    ),
}
LANGUAGES = {"en": "English", "de": "German", "fr": "French", "es": "Spanish"}
ASSETS = ["*.safetensors", "*.json", "*.txt", "tokenizer.model", "tokenizer.vocab"]


def checkpoint(model_id, revision):
    from huggingface_hub import snapshot_download

    extra_cache = os.getenv("HF_HUB_CACHE")
    if extra_cache:
        path = (
            Path(extra_cache).expanduser()
            / ("models--" + model_id.replace("/", "--"))
            / "snapshots"
            / revision
        )
        if (path / "model.safetensors").is_file() and (path / "config.json").is_file():
            return path
    return Path(
        snapshot_download(
            model_id,
            revision=revision,
            allow_patterns=ASSETS,
            cache_dir=DATA / "models",
        )
    )


def run(engine):
    import mlx.core as mx
    import numpy as np
    from mlx_audio.stt.utils import load_model

    name, family, model_id, revision = MODELS[engine]
    path = checkpoint(model_id, revision)
    start = perf_counter()
    model = load_model(path, model_type=family, lazy=False)
    mx.synchronize()
    load_seconds = perf_counter() - start
    rows = []
    corpus = json.loads((SITE / "data/corpus.json").read_text())
    for clip in corpus:
        audio_path = SITE / clip["audio"]
        pcm = subprocess.check_output(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostdin",
                "-loglevel",
                "error",
                "-i",
                str(audio_path),
                "-ac",
                "1",
                "-ar",
                "16000",
                "-f",
                "f32le",
                "pipe:1",
            ]
        )
        if not pcm:
            raise ValueError(f"Empty audio file {clip['id']}")
        samples = mx.array(np.frombuffer(pcm, dtype="<f4"))
        mx.eval(samples)
        mx.synchronize()
        options = {}
        if family == "whisper":
            options = {
                "language": clip["lang"],
                "task": "transcribe",
                "temperature": 0.0,
                "condition_on_previous_text": False,
            }
        elif family == "nemotron_asr":
            options = {"language": clip["lang"]}
        elif family == "qwen3_asr":
            # Qwen's trained language prefix takes a full English language name.
            options = {
                "language": LANGUAGES[clip["lang"]],
                "temperature": 0.0,
                "max_tokens": 128,
            }
        start = perf_counter()
        transcript = model.generate(samples, **options).text.strip()
        mx.synchronize()
        elapsed = perf_counter() - start
        rows.append(
            {
                "clip": clip["id"],
                "transcript": transcript,
                "seconds": round(elapsed, 6),
                "audioSha256": hashlib.sha256(audio_path.read_bytes()).hexdigest(),
                "pcmSha256": hashlib.sha256(pcm).hexdigest(),
                "duration": len(pcm) / (16000 * 4),
            }
        )
        print(f"{engine} {len(rows)}/{len(corpus)} {clip['id']}", flush=True)
    files = {f for pattern in ASSETS for f in path.glob(pattern) if f.is_file()}
    return {
        "id": engine,
        "name": name,
        "model": model_id,
        "revision": revision,
        "hardware": mx.device_info()["device_name"],
        "runtime": f"mlx-audio {version('mlx-audio')} / MLX {version('mlx')}",
        "os": platform.platform(),
        "date": datetime.datetime.now(datetime.UTC).date().isoformat(),
        "modelBytes": sum(f.stat().st_size for f in files),
        "weightsBytes": sum(
            f.stat().st_size for f in files if f.suffix == ".safetensors"
        ),
        "peakRssBytes": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
        "peakMlxBytes": mx.get_peak_memory(),
        "loadSeconds": round(load_seconds, 6),
        "languageHint": engine != "parakeet-v3",
        "protocol": "Independent full clips, 16 kHz mono PCM. Fresh process per model, cached local weights, first clip includes first-inference cost. Decode, resampling and model loading excluded from per-clip time. No transcript prompt, hotwords or earlier clip context.",
        "results": rows,
    }


def main():
    # Separate processes isolate process high-water marks and release unified memory.
    runs = []
    for engine in MODELS:
        with ProcessPoolExecutor(
            max_workers=1, mp_context=get_context("spawn")
        ) as pool:
            runs.append(pool.submit(run, engine).result())
    output = SITE / "data/runs.json"
    temporary = output.with_suffix(".tmp")
    temporary.write_text(
        json.dumps(runs, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    )
    temporary.replace(output)


if __name__ == "__main__":
    main()
