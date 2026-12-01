from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS_PATH = ROOT / "scripts" / "narration" / "output" / "narration-scripts.json"
MANIFEST_PATH = ROOT / "src" / "data" / "narrationManifest.json"
AUDIO_ROOT = ROOT / "public" / "audio" / "narration"

ENGINE = "edge-tts-microsoft-neural"
VOICE_BY_LANGUAGE = {
    "en": "en-IN-NeerjaNeural",
    "hi": "hi-IN-SwaraNeural",
}
RATE = "-8%"
PITCH = "+0Hz"
MAX_TEXT_LENGTH = 3500


def read_manifest() -> dict:
    if MANIFEST_PATH.exists():
        try:
            value = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(value, dict) and isinstance(value.get("items"), dict):
                return value
        except json.JSONDecodeError:
            pass
    return {"version": 1, "engine": ENGINE, "items": {}}


def write_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def normalize_for_speech(text: str) -> str:
    # Keep punctuation as authored so the neural voice can phrase the story
    # naturally; collapse only extra whitespace introduced by script export.
    return re.sub(r"[ \t]+", " ", text).strip()


async def generate_track(
    text: str,
    language: str,
    location_id: str,
    overwrite: bool,
    manifest: dict,
) -> None:
    text = normalize_for_speech(text)
    if not text:
        raise ValueError(f"Empty {language} narration for place {location_id}.")
    if len(text) > MAX_TEXT_LENGTH:
        raise ValueError(
            f"Place {location_id} has {len(text)} characters. "
            f"Keep each complete story below {MAX_TEXT_LENGTH} characters "
            "or split it into authored narration chapters before generation."
        )

    output_dir = AUDIO_ROOT / language
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / f"{location_id}.mp3"
    existing = manifest.get("items", {}).get(location_id, {}).get(language)

    if not overwrite and existing and output_path.exists() and output_path.stat().st_size > 1024:
        print(f"Keeping existing {language}/{location_id}")
        return

    voice = VOICE_BY_LANGUAGE[language]
    temporary_path = output_path.with_suffix(".tmp.mp3")
    print(f"Generating {language.upper()} narration for place {location_id} with {voice}...")

    communicate = edge_tts.Communicate(
        text=text,
        voice=voice,
        rate=RATE,
        pitch=PITCH,
    )
    await communicate.save(str(temporary_path))

    if not temporary_path.exists() or temporary_path.stat().st_size <= 1024:
        temporary_path.unlink(missing_ok=True)
        raise RuntimeError(f"The speech service returned an empty track for {language}/{location_id}.")

    temporary_path.replace(output_path)
    manifest.setdefault("items", {}).setdefault(location_id, {})[language] = (
        f"/audio/narration/{language}/{location_id}.mp3"
    )
    manifest["engine"] = ENGINE
    manifest.setdefault("voices", {}).update(VOICE_BY_LANGUAGE)
    write_manifest(manifest)
    print(f"Saved {output_path.relative_to(ROOT)} ({output_path.stat().st_size:,} bytes)")


async def main_async(args: argparse.Namespace) -> int:
    if not SCRIPTS_PATH.exists():
        print("Narration scripts are missing. Run: npm run narration:export", file=sys.stderr)
        return 1

    payload = json.loads(SCRIPTS_PATH.read_text(encoding="utf-8"))
    scripts = payload.get("scripts", {})
    if not isinstance(scripts, dict) or not scripts:
        print("The exported narration file contains no locations.", file=sys.stderr)
        return 1

    languages = ["en", "hi"] if args.language == "all" else [args.language]
    location_ids = [str(args.location)] if args.location is not None else list(scripts)
    if args.limit is not None:
        location_ids = location_ids[:max(0, args.limit)]

    unknown = [location_id for location_id in location_ids if location_id not in scripts]
    if unknown:
        print(f"Unknown place IDs: {', '.join(unknown)}", file=sys.stderr)
        return 1

    manifest = read_manifest()
    failed: list[str] = []

    for location_id in location_ids:
        for language in languages:
            text = str(scripts[location_id].get(language, "")).strip()
            if not text:
                failed.append(f"{location_id}/{language}: empty script")
                continue
            try:
                await generate_track(text, language, location_id, args.overwrite, manifest)
            except Exception as error:  # keep processing other tracks; fail the run at the end
                failed.append(f"{location_id}/{language}: {error}")
                print(f"ERROR {failed[-1]}", file=sys.stderr)

    expected = len(location_ids) * len(languages)
    generated = sum(
        1
        for location_id in location_ids
        for language in languages
        if (
            (manifest.get("items", {}).get(location_id, {}).get(language))
            and (
                ROOT / "public" / manifest["items"][location_id][language].lstrip("/")
            ).exists()
        )
    )

    print(f"Generated or verified {generated} of {expected} requested tracks.")
    if failed:
        print("Some narration tracks could not be generated:", file=sys.stderr)
        for item in failed:
            print(f"  - {item}", file=sys.stderr)
        return 1

    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate complete Hindi and Indian-English neural narration MP3s."
    )
    parser.add_argument("--language", choices=["en", "hi", "all"], default="all")
    parser.add_argument("--location", type=int, help="Generate one place ID only.")
    parser.add_argument("--limit", type=int, help="Generate only the first N places.")
    parser.add_argument("--overwrite", action="store_true", help="Regenerate existing tracks.")
    return parser.parse_args()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main_async(parse_args())))
