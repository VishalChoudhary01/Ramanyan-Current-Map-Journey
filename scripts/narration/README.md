# Natural Hindi and Indian-English narration

The application plays one complete story recording for each location. It does not split a place's story into tiny generated clips, and the guided map waits until that recording ends before moving to the next place.

## Voice engine

Audio is generated in advance with **Indic-Speak by Bodhan AI / AI4Bharat**. The model is designed for Indian languages, code-mixed Indian writing and long-form narration. It has production support for Hindi and English, multiple recorded speakers, and is intended for uses including audiobooks and in-app narration.

- Model and current instructions: https://huggingface.co/bodhan-ai/indic-speak
- Model terms: Indic Open Model License v1.0 (read the complete terms before use)

The project uses the same speaker name, **Amit**, for Hindi and Indian English so the narrator remains consistent across the language switch. A descriptive delivery prompt asks for calm, expressive, clear epic storytelling. Voice quality and pronunciation still need listening review by fluent speakers before publishing.

The model is approximately 3.8 billion parameters and its files are several gigabytes. It is free to use under its own license, but it is not a lightweight browser library. A GPU with sufficient memory is recommended for generation. The first model download is large. The app's visitors do not download the model or need a model runtime; they only download the small finished audio track for the selected story.

## One-time setup

1. Create or sign in to a Hugging Face account.
2. Open the model page and request/accept access to its files. Review the current Indic Open Model License and upstream model conditions.
3. Use Python 3.10 or newer in a separate environment.

   ```bash
   python -m venv .venv-tts
   # Windows PowerShell
   .venv-tts\\Scripts\\Activate.ps1
   # macOS / Linux
   source .venv-tts/bin/activate

   pip install -r scripts/narration/requirements.txt
   hf auth login
   ```

4. Export all current English and Hindi scripts:

   ```bash
   npm run narration:export
   ```

5. Generate one sample in each language first:

   ```bash
   python scripts/narration/generate_narration.py --location 0 --language hi
   python scripts/narration/generate_narration.py --location 0 --language en
   ```

6. Listen to both samples and verify names, pauses, pronunciation, and the complete ending. Then generate the full set:

   ```bash
   python scripts/narration/generate_narration.py --language all
   ```

You can also use `--limit 2` to generate the first two places only, or `--overwrite` to regenerate selected tracks.

## Files and resuming

Tracks are saved to:

```text
public/audio/narration/en/{locationId}.mp3
public/audio/narration/hi/{locationId}.mp3
```

If FFmpeg is installed, the generator stores compressed MP3 files at 96 kbps. Otherwise, it keeps WAV files. The manifest `src/data/narrationManifest.json` is updated after every successful track, so a stopped generation can be resumed without redoing completed locations.

## Playback behavior

- A generated full-story audio file is preferred when it exists in the manifest.
- Until the generated file is installed, the app uses the device's speech voice as a fallback. This fallback can sound different from phone to phone and is not the intended final voice quality.
- Browser fallback speech is split at sentence boundaries and read sequentially to reduce browser clipping.
- Manual narration holds the map timer while the story is being read.
- With automatic narration enabled, the next location begins only after the full current story finishes.
- No audio starts just because a visitor opens the app.
- The transcript remains available in the location panel.

If you deploy generated tracks, include the manifest update and matching files in the same release. Never publish a manifest entry for an audio file that is missing from the deployed build.
