# Natural narration assets

The app prefers pre-generated narration audio for each story location and language. A single audio file contains the whole location script, so map movement cannot replace one sentence with the next location's narration.

## Voice engine

The generation helper uses **AI4Bharat Indic Parler-TTS**, an open model released under Apache-2.0. It supports Hindi and English, uses named speakers, and accepts a voice description for pacing and expressive delivery.

The model repository currently requires you to sign in to Hugging Face and accept its access conditions before downloading the weights. This is a one-time model-access step, not a runtime dependency for visitors.

- Model: https://huggingface.co/ai4bharat/indic-parler-tts
- License and language support: https://huggingface.co/ai4bharat/indic-parler-tts

The generator uses the recommended Hindi speaker Rohit and English speaker Thoma so each language has a consistent narrator. Listen to the generated samples before publishing them; voice quality and pronunciation should be reviewed by fluent speakers.

## Generate the scripts and audio

Use Python 3.10 or 3.11. A CUDA-enabled GPU is recommended for practical generation time, though the script can use CPU if needed.

1. Sign in to Hugging Face, open the model page above, and accept the model's access conditions.
2. Install the dependencies from the repository root:

   ```bash
   python -m venv .venv-tts
   # Windows PowerShell
   .venv-tts\\Scripts\\Activate.ps1
   # macOS / Linux
   source .venv-tts/bin/activate

   pip install -r scripts/narration/requirements.txt
   hf auth login
   ```

3. Export the English and Hindi scripts from the source story data:

   ```bash
   npm run narration:export
   ```

4. Generate every location in both languages:

   ```bash
   python scripts/narration/generate_narration.py --language all
   ```

   Generate one sample before the full set:

   ```bash
   python scripts/narration/generate_narration.py --location 0 --language hi
   python scripts/narration/generate_narration.py --location 0 --language en
   ```

The files are written to `public/audio/narration/{language}/{locationId}.mp3`. If FFmpeg is unavailable, the generator keeps WAV files instead and records their actual paths in the manifest. The manifest at `src/data/narrationManifest.json` is updated after each successfully generated track, so interrupted runs can be resumed.

Review pronunciation, names, pacing and the complete beginning/end of each track before publishing. You can regenerate selected tracks with `--overwrite`.

## Playback behavior

- Generated audio is preferred whenever a track exists in the manifest.
- The app falls back to short, sequential device-speech chunks only when that location has no generated audio.
- Manual narration holds map autoplay until the spoken part finishes.
- With automatic narration enabled, the next map location starts only after the complete current narration ends.
- Pause/resume uses the active audio or speech queue; selecting another location intentionally stops the previous narration.
- No speech begins automatically on the first visit.

No model weights or API keys are shipped to the browser. Visitors download only the small audio track for the selected location.
