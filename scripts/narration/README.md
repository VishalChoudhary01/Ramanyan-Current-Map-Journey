# Natural Hindi and Indian-English narration

The app plays a complete pre-generated MP3 for each story location. It never uses the browser's synthetic speech voice. If a natural recording is not available, the page shows that clearly and does not play a computer voice. The feature branch also contains a GitHub Actions workflow that generates all 41 Hindi and all 41 Indian-English tracks, then commits the MP3 files and manifest to the same branch.

## Voice generation

The current generator uses the open-source **edge-tts** Python package to request speech from Microsoft Edge's online neural text-to-speech service. It needs no Edge browser installation, paid API key, or local GPU.

- Package and usage: https://pypi.org/project/edge-tts/
- Source and license: https://github.com/rany2/edge-tts
- Microsoft voice catalogue: https://learn.microsoft.com/azure/ai-services/speech-service/language-support

Selected voices:
- Hindi: `hi-IN-SwaraNeural`
- Indian English: `en-IN-NeerjaNeural`

Both are neural Indian voices. They are slowed slightly for story narration. The voice service is an online Microsoft Edge endpoint accessed through a community-maintained client, not a guaranteed Azure Speech API. The provider may change availability or access behavior, so keep the generated MP3s in the repository rather than making visitors depend on a live synthesis request. It is a no-API-key generation path, not an official Azure commercial service; do not treat it as a production SLA.

The two languages use their matching Indian voice families; they are not the same human voice. Listen to sample tracks and review names and pronunciation before merging the completed audio.

## Generate the audio

The feature-branch workflow runs automatically when the narration generator or source story scripts change. It writes the MP3s into the branch and commits the manifest alongside them. The same script can also be run locally.

Use Python 3.10 or newer:

```bash
python -m venv .venv-tts
# Windows PowerShell
.venv-tts\\Scripts\\Activate.ps1
# macOS / Linux
source .venv-tts/bin/activate

pip install -r scripts/narration/requirements.txt
npm run narration:export
```

Generate one Hindi and one English sample first:

```bash
python scripts/narration/generate_narration.py --location 0 --language hi
python scripts/narration/generate_narration.py --location 0 --language en
```

Listen to both files and check pronunciation, pacing, names and the complete ending. Then generate all places:

```bash
python scripts/narration/generate_narration.py --language all
```

Options:
- `--location 12`: one place only
- `--limit 2`: first two places in the exported script list
- `--overwrite`: regenerate tracks that already exist

Each story must fit within the service's supported text size. The generator fails the track rather than silently truncating long narration. It writes to a temporary file and only updates the manifest after a non-empty MP3 is saved.

## Audio file locations

```text
public/audio/narration/en/{locationId}.mp3
public/audio/narration/hi/{locationId}.mp3
```

The manifest at `src/data/narrationManifest.json` maps each place and language to its audio path. Commit the manifest and matching MP3s together.

## Playback behavior

- The app only plays generated MP3 recordings.
- The browser's computerized speech fallback is disabled.
- Manual playback can pause and resume the same recording.
- Automatic journey narration waits for the complete location recording before moving forward.
- If an automatic narration file is missing, the guided journey stops and shows a message instead of skipping the location.
- No narration starts automatically on the first visit.
