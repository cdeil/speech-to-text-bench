"""Generate the public short-answer FLAC corpus with eSpeak NG and FFmpeg."""

import hashlib
import json
import os
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
CACHE = Path(
    os.environ.get(
        "SPEECH_TO_TEXT_BENCH_DATA", Path.home() / "data" / "speech-to-text-bench"
    )
)
RATE = 16000
REV = "630d7dab4c040882834de6fa21baf9a60372accd"
HUMAN_URL = (
    f"https://raw.githubusercontent.com/soerenab/AudioMNIST/{REV}/data/01/7_01_0.wav"
)
HUMAN_SHA = "349bf12df1736c8d19a8beb0ac03d630dda77bd43cd1e972ba18ca3c68029b3a"

# Sibling numbers share the same voice, rate, volume, and question in the UI.
# Fields are ID suffix, category, reference, accepted variants, educational context.
SCRIPTS = {
    "en": [
        ("fifteen", "basics", "Fifteen.", ["15"], "Which number did you hear?"),
        ("fifty", "basics", "Fifty.", ["50"], "Which number did you hear?"),
        ("wrong", "education", "Five.", ["5"], "What is two plus two?"),
        (
            "time",
            "education",
            "Quarter past three.",
            ["3:15", "03:15"],
            "What time is it?",
        ),
        (
            "moon",
            "education",
            "No, the Moon reflects sunlight.",
            [],
            "Does the Moon make its own light?",
        ),
        ("game", "game", "Turn left at the red gate.", [], "Give a movement command."),
    ],
    "de": [
        ("vierzehn", "basics", "Vierzehn.", ["14"], "Welche Zahl hast du gehört?"),
        ("vierzig", "basics", "Vierzig.", ["40"], "Welche Zahl hast du gehört?"),
        ("wrong", "education", "Fünf.", ["5"], "Was ist zwei plus zwei?"),
        ("time", "education", "Halb vier.", ["3:30", "03:30"], "Wie spät ist es?"),
        (
            "moon",
            "education",
            "Nein, der Mond reflektiert das Sonnenlicht.",
            [],
            "Leuchtet der Mond von selbst?",
        ),
        (
            "game",
            "game",
            "Bieg am roten Tor links ab.",
            [],
            "Gib einen Bewegungsbefehl.",
        ),
    ],
    "fr": [
        ("treize", "basics", "Treize.", ["13"], "Quel nombre as-tu entendu ?"),
        ("seize", "basics", "Seize.", ["16"], "Quel nombre as-tu entendu ?"),
        ("wrong", "education", "Cinq.", ["5"], "Combien font deux plus deux ?"),
        (
            "time",
            "education",
            "Trois heures et quart.",
            ["3 h 15", "3:15", "03:15"],
            "Quelle heure est-il ?",
        ),
        (
            "moon",
            "education",
            "Non, la Lune renvoie la lumière du Soleil.",
            [],
            "La Lune produit-elle sa propre lumière ?",
        ),
        (
            "game",
            "game",
            "Tourne à gauche devant la porte rouge.",
            [],
            "Donne un ordre de déplacement.",
        ),
    ],
    "es": [
        ("dos", "basics", "Dos.", ["2"], "¿Qué número has oído?"),
        ("doce", "basics", "Doce.", ["12"], "¿Qué número has oído?"),
        ("wrong", "education", "Cinco.", ["5"], "¿Cuánto es dos más dos?"),
        ("time", "education", "Las tres y cuarto.", ["3:15", "03:15"], "¿Qué hora es?"),
        (
            "moon",
            "education",
            "No, la Luna refleja la luz del Sol.",
            [],
            "¿La Luna produce su propia luz?",
        ),
        (
            "game",
            "game",
            "Gira a la izquierda en la puerta roja.",
            [],
            "Da una orden de movimiento.",
        ),
    ],
}
VOICES = {"en": "en-us", "de": "de", "fr": "fr-fr", "es": "es"}


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def human_source():
    original = CACHE / "sources" / "audiomnist-7_01_0.wav"
    original.parent.mkdir(parents=True, exist_ok=True)
    if not original.exists():
        with urlopen(HUMAN_URL, timeout=30) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != HUMAN_SHA:
            raise ValueError("Upstream human WAV checksum mismatch")
        original.write_bytes(data)
    if digest(original) != HUMAN_SHA:
        raise ValueError("Cached human WAV checksum mismatch")
    return original


def main():
    target = SITE / "audio"
    target.mkdir(parents=True, exist_ok=True)
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    scratch = CACHE / "tasks" / "corpus"
    scratch.mkdir(parents=True, exist_ok=True)
    rows = []
    with TemporaryDirectory(dir=scratch) as directory:
        work = Path(directory)
        wav = work / "in.wav"

        def emit(item, source_file):
            flac = work / "out.flac"
            subprocess.run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-y",
                    "-i",
                    str(source_file),
                    "-map_metadata",
                    "-1",
                    "-fflags",
                    "+bitexact",
                    "-flags:a",
                    "+bitexact",
                    "-ac",
                    "1",
                    "-ar",
                    str(RATE),
                    "-sample_fmt",
                    "s16",
                    "-compression_level",
                    "8",
                    str(flac),
                ],
                check=True,
            )
            props = json.loads(
                subprocess.check_output(
                    [
                        "ffprobe",
                        "-v",
                        "error",
                        "-show_entries",
                        "stream=sample_rate,channels,bits_per_raw_sample,duration_ts,time_base",
                        "-of",
                        "json",
                        str(flac),
                    ]
                )
            )["streams"][0]
            assert (
                props["sample_rate"],
                props["channels"],
                props["bits_per_raw_sample"],
                props["time_base"],
            ) == (str(RATE), 1, "16", "1/16000")
            audio = f"audio/{item['id']}.flac"
            item.update(
                audio=audio, seconds=props["duration_ts"] / RATE, sha256=digest(flac)
            )
            (SITE / audio).write_bytes(flac.read_bytes())
            rows.append(item)

        for lang, examples in SCRIPTS.items():
            for suffix, category, reference, accept, context in examples:
                voice = VOICES[lang]
                subprocess.run(
                    [
                        "espeak-ng",
                        "-v",
                        voice,
                        "-s",
                        "155",
                        "-p",
                        "48",
                        "-a",
                        "100",
                        "-w",
                        str(wav),
                        reference,
                    ],
                    check=True,
                )
                item = {
                    "id": f"{lang}-{suffix}",
                    "lang": lang,
                    "reference": reference,
                    "category": category,
                    "source": "synthetic",
                    "accept": accept,
                    "context": context,
                    "voice": voice,
                }
                if suffix == "wrong":
                    item["intentionalWrongAnswer"] = True
                emit(item, wav)
        emit(
            {
                "id": "en-human-seven",
                "lang": "en",
                "reference": "Seven.",
                "category": "basics",
                "source": "adult",
                "accept": ["7"],
                "context": "Which digit did the speaker say?",
                "credit": "AudioMNIST, speaker 01, MIT",
                "sourceUrl": HUMAN_URL,
                "sourceSha256": HUMAN_SHA,
            },
            human_source(),
        )
        with wave.open(str(wav), "wb") as silence:
            silence.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            silence.writeframes(bytes(RATE * 2 * 2))
        emit(
            {
                "id": "en-silence",
                "lang": "en",
                "reference": "",
                "category": "control",
                "source": "silence",
                "accept": [],
                "context": "Wait without saying anything.",
            },
            wav,
        )

    assert len({row["id"] for row in rows}) == len(rows)
    (SITE / "data" / "corpus.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n"
    )
    print(
        f"{len(rows)} clips | {sum(r['seconds'] for r in rows):.2f} s | "
        f"{sum((SITE / r['audio']).stat().st_size for r in rows):,} bytes"
    )


if __name__ == "__main__":
    main()
