from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from parler_tts import ParlerTTSForConditionalGeneration
from transformers import AutoTokenizer

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS_PATH = ROOT / "scripts" / "narration" / "output" / "narration-scripts.json"
MANIFEST_PATH = ROOT / "src" / "data" / "narrationManifest.json"
AUDIO_ROOT = ROOT / "public" / "audio" / "narration"
MODEL_ID = "ai4bharat/indic-parler-tts"

VOICE_DESCRIPTIONS = {
    "en": (
        "Thoma speaks in a warm, clear Indian English male voice. "
        "He narrates an epic story like a thoughtful audiobook narrator, "
        "with natural phrasing, gentle expressive changes, measured pacing, "
        "and short pauses at sentence boundaries. The recording is close, "
        "dry, and very clear, with no music or background noise."
    ),
    "hi": (
        "Rohit speaks in a warm, clear Hindi male voice. "
        "He narrates an epic story like a thoughtful audiobook narrator, "
        "with natural phrasing, gentle expressive changes, measured pacing, "
        "and short pauses at sentence boundaries. The recording is close, "
        "dry, and very clear, with no music or background noise."
    ),
}


def split_text(text: str, max_chars: int = 300) -> list[str]:
    """Split only between complete sentences where possible."""
    sentences = re.split(r"(?<=[.!?।॥])\s+", text.strip())
    chunks: list[str] = []
    current = ""

    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue

        if len(sentence) > max_chars:
            words = sentence.split()
            fragments: list[str] = []
            fragment = ""
            for word in words:
                candidate = f"{fragment} {word}".strip()
                if len(candidate) > max_chars and fragment:
                    fragments.append(fragment)
                    fragment = word
                else:
                    fragment = candidate
            if fragment:
                fragments.append(fragment)
        else:
            fragments = [sentence]

        for fragment in fragments:
            candidate = f"{current} {fragment}".strip()
            if len(candidate) > max_chars and current:
                chunks.append(current)
                current = fragment
            else:
                current = candidate

    if current:
        chunks.append(current)

    return chunks


def ensure_manifest() -> dict:
    if MANIFEST_PATH.exists():
        try:
            value = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(value, dict) and isinstance(value.get("items"), dict):
                return value
        except json.JSONDecodeError:
            pass
    return {"version": 1, "items": {}}


def write_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def load_model():
    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    print(f"Loading {MODEL_ID} on {device} ({dtype})...")
    model = ParlerTTSForConditionalGeneration.from_pretrained(
        MODEL_ID,
        torch_dtype=dtype,
        low_cpu_mem_usage=True,
    ).to(device)
    model.eval()
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
    description_tokenizer = AutoTokenizer.from_pretrained(
        model.config.text_encoder._name_or_path
    )
    return model, tokenizer, description_tokenizer, device


def generate_audio(model, tokenizer, description_tokenizer, device: str, text: str, language: str):
    pieces = split_text(text)
    generated: list[np.ndarray] = []
    sample_rate = int(model.config.sampling_rate)
    silence = np.zeros(int(sample_rate * 0.32), dtype=np.float32)
    description = VOICE_DESCRIPTIONS[language]

    for index, piece in enumerate(pieces, start=1):
        print(f"    speech part {index}/{len(pieces)} ({len(piece)} characters)")
        description_inputs = description_tokenizer(
            description,
            return_tensors="pt",
        ).to(device)
        prompt_inputs = tokenizer(
            piece,
            return_tensors="pt",
        ).to(device)

        with torch.inference_mode():
            output = model.generate(
                input_ids=description_inputs.input_ids,
                attention_mask=description_inputs.attention_mask,
                prompt_input_ids=prompt_inputs.input_ids,
                prompt_attention_mask=prompt_inputs.attention_mask,
            )

        audio = output.detach().float().cpu().numpy().squeeze()
        if audio.ndim != 1 or audio.size == 0:
            raise RuntimeError(f"Model returned an invalid audio segment for: {piece[:80]}")
        audio = np.nan_to_num(audio.astype(np.float32), copy=False)
        peak = float(np.max(np.abs(audio)))
        if peak > 0:
            audio = audio / max(1.0, peak)
        generated.append(audio)
        if index < len(pieces):
            generated.append(silence)

        del output
        if device == "cuda":
            torch.cuda.empty_cache()

    return np.concatenate(generated), sample_rate


def encode_audio(wav_path: Path, final_path: Path) -> str:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        final_path = final_path.with_suffix(".wav")
        shutil.move(str(wav_path), str(final_path))
        return final_path.suffix

    command = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(wav_path),
        "-vn", "-ac", "1", "-ar", "24000",
        "-codec:a", "libmp3lame", "-b:a", "96k",
        str(final_path),
    ]
    subprocess.run(command, check=True)
    wav_path.unlink(missing_ok=True)
    return final_path.suffix


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate complete Hindi and Indian-English narration files."
    )
    parser.add_argument("--language", choices=["en", "hi", "all"], default="all")
    parser.add_argument("--location", type=int, help="Generate one location ID only.")
    parser.add_argument("--overwrite", action="store_true", help="Replace existing audio files.")
    args = parser.parse_args()

    if not SCRIPTS_PATH.exists():
        print("Narration scripts are missing. Run: npm run narration:export", file=sys.stderr)
        return 1

    payload = json.loads(SCRIPTS_PATH.read_text(encoding="utf-8"))
    scripts = payload.get("scripts", {})
    manifest = ensure_manifest()

    selected_languages = ["en", "hi"] if args.language == "all" else [args.language]
    selected_ids = [str(args.location)] if args.location is not None else list(scripts)
    unknown = [location_id for location_id in selected_ids if location_id not in scripts]
    if unknown:
        print(f"Unknown location IDs: {', '.join(unknown)}", file=sys.stderr)
        return 1

    model, tokenizer, description_tokenizer, device = load_model()

    for location_id in selected_ids:
        for language in selected_languages:
            text = scripts[location_id].get(language, "").strip()
            if not text:
                print(f"Skipping location {location_id} ({language}): empty script")
                continue

            output_dir = AUDIO_ROOT / language
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / f"{location_id}.mp3"
            existing = manifest["items"].get(location_id, {}).get(language)
            if existing and not args.overwrite:
                existing_path = ROOT / "public" / existing.lstrip("/")
                if existing_path.exists():
                    print(f"Skipping existing {language}/{location_id}")
                    continue

            print(f"Generating {language.upper()} narration for location {location_id}...")
            with tempfile.TemporaryDirectory(prefix="ramayana-tts-") as temp_dir:
                wav_path = Path(temp_dir) / f"{location_id}.wav"
                audio, sample_rate = generate_audio(
                    model, tokenizer, description_tokenizer, device, text, language
                )
                sf.write(wav_path, audio, sample_rate, subtype="PCM_16")
                extension = encode_audio(wav_path, output_path)
                relative_path = f"/audio/narration/{language}/{location_id}{extension}"

            manifest["items"].setdefault(location_id, {})[language] = relative_path
            write_manifest(manifest)
            print(f"Saved {relative_path}")

    print(f"Manifest updated: {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
