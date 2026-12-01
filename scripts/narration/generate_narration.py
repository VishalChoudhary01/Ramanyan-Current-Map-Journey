from __future__ import annotations

import argparse
import importlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from huggingface_hub import hf_hub_download

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS_PATH = ROOT / "scripts" / "narration" / "output" / "narration-scripts.json"
MANIFEST_PATH = ROOT / "src" / "data" / "narrationManifest.json"
AUDIO_ROOT = ROOT / "public" / "audio" / "narration"
CODE_REPO_ID = "bodhan-ai/indic-speak"
MODEL_ID = "bodhan-ai/indic-speak-preview-v2"

# Use the same speaker in both languages to keep the storyteller's identity
# consistent. "Amit" is listed for both Hindi and Indian English in the model card.
SPEAKER = "Amit"
STYLE = (
    "A warm, clear and expressive Indian storyteller narrating an epic audiobook. "
    "Natural conversational phrasing, unhurried pace, gentle emphasis on important "
    "names and moments, and calm pauses between sentences. Very clear audio, "
    "close studio recording, no music and no background noise."
)
SAMPLE_RATE = 24_000


def load_tts():
    """Load the model's own inference helper without copying model weights."""
    inference_file = hf_hub_download(
        repo_id=CODE_REPO_ID,
        filename="inference.py",
    )
    inference_dir = str(Path(inference_file).parent)
    if inference_dir not in sys.path:
        sys.path.insert(0, inference_dir)

    module = importlib.import_module("inference")
    tts_class = getattr(module, "TTS", None)
    if tts_class is None:
        raise RuntimeError(
            "The Indic-Speak model repository does not expose inference.TTS. "
            "Check the model card for updated inference instructions."
        )

    print(f"Loading {MODEL_ID}. The first run downloads the model weights.")
    return tts_class(MODEL_ID)


def read_manifest() -> dict:
    if MANIFEST_PATH.exists():
        try:
            value = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(value, dict) and isinstance(value.get("items"), dict):
                return value
        except json.JSONDecodeError:
            pass
    return {"version": 1, "engine": MODEL_ID, "items": {}}


def write_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def to_mono_float32(audio: object) -> np.ndarray:
    samples = np.asarray(audio, dtype=np.float32).squeeze()
    if samples.ndim == 2:
        # Models may return [channels, frames] or [frames, channels].
        if samples.shape[0] <= 2:
            samples = samples.mean(axis=0)
        else:
            samples = samples.mean(axis=1)
    if samples.ndim != 1 or samples.size == 0:
        raise RuntimeError("Indic-Speak returned an empty or unsupported audio shape.")
    return np.nan_to_num(samples, copy=False)


def save_track(tts, text: str, language: str, location_id: str, overwrite: bool) -> str:
    output_dir = AUDIO_ROOT / language
    output_dir.mkdir(parents=True, exist_ok=True)
    wav_path = output_dir / f"{location_id}.wav"
    mp3_path = output_dir / f"{location_id}.mp3"

    if not overwrite and (mp3_path.exists() or wav_path.exists()):
        existing = mp3_path if mp3_path.exists() else wav_path
        print(f"Keeping existing {language}/{location_id}")
        return f"/audio/narration/{language}/{existing.name}"

    print(f"Generating {language.upper()} story for place {location_id}...")
    # Each location is sent as one complete script. Indic-Speak is designed for
    # long-form speech; never generate tiny sentence fragments that sound stitched.
    audio = to_mono_float32(tts(text, speaker=SPEAKER, style=STYLE))
    sf.write(wav_path, audio, SAMPLE_RATE, subtype="PCM_16")

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav_path),
                "-vn", "-ac", "1", "-ar", str(SAMPLE_RATE),
                "-codec:a", "libmp3lame", "-b:a", "96k",
                str(mp3_path),
            ],
            check=True,
        )
        wav_path.unlink(missing_ok=True)
        return f"/audio/narration/{language}/{mp3_path.name}"

    print("FFmpeg not found; keeping the uncompressed WAV file.")
    return f"/audio/narration/{language}/{wav_path.name}"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate complete Hindi and Indian-English Ramayana story narration."
    )
    parser.add_argument("--language", choices=["en", "hi", "all"], default="all")
    parser.add_argument("--location", type=int, help="Generate one location ID only.")
    parser.add_argument("--limit", type=int, help="Generate only the first N locations.")
    parser.add_argument("--overwrite", action="store_true", help="Replace existing tracks.")
    args = parser.parse_args()

    if not SCRIPTS_PATH.exists():
        print("Narration scripts are missing. Run: npm run narration:export", file=sys.stderr)
        return 1

    payload = json.loads(SCRIPTS_PATH.read_text(encoding="utf-8"))
    scripts = payload.get("scripts", {})
    if not isinstance(scripts, dict) or not scripts:
        print("The exported narration file contains no locations.", file=sys.stderr)
        return 1

    selected_languages = ["en", "hi"] if args.language == "all" else [args.language]
    selected_ids = [str(args.location)] if args.location is not None else list(scripts)
    if args.limit is not None:
        selected_ids = selected_ids[:max(0, args.limit)]

    unknown = [location_id for location_id in selected_ids if location_id not in scripts]
    if unknown:
        print(f"Unknown location IDs: {', '.join(unknown)}", file=sys.stderr)
        return 1

    manifest = read_manifest()
    tts = load_tts()

    for location_id in selected_ids:
        for language in selected_languages:
            text = str(scripts[location_id].get(language, "")).strip()
            if not text:
                print(f"Skipping place {location_id} ({language}): empty script")
                continue

            existing = manifest["items"].get(location_id, {}).get(language)
            if existing and not args.overwrite:
                existing_path = ROOT / "public" / existing.lstrip("/")
                if existing_path.exists():
                    print(f"Keeping existing {language}/{location_id}")
                    continue

            relative_path = save_track(
                tts,
                text,
                language,
                location_id,
                args.overwrite,
            )
            manifest.setdefault("items", {}).setdefault(location_id, {})[language] = relative_path
            manifest["engine"] = MODEL_ID
            write_manifest(manifest)

    print(f"Manifest updated: {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
