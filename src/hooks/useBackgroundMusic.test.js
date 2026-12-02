import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const audioAssetUrl = new URL('../../public/audio/bgm/indian-tanpura.mp3', import.meta.url);
const hookSource = readFileSync(new URL('./useBackgroundMusic.js', import.meta.url), 'utf8');

test('the selected local tanpura recording is present and has an MP3 signature', () => {
  const audio = readFileSync(audioAssetUrl);
  const hasId3Header = audio.subarray(0, 3).toString('ascii') === 'ID3';
  const hasMpegFrameHeader = audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;

  assert.ok(audio.length > 512 * 1024, 'the committed soundtrack should not be an empty or placeholder file');
  assert.ok(hasId3Header || hasMpegFrameHeader, 'the committed soundtrack should contain an MP3 header');
});

test('the background player uses the committed asset and enables looping', () => {
  assert.match(hookSource, /const AUDIO_SOURCE = '\\/audio\\/bgm\\/indian-tanpura\\.mp3'/);
  assert.match(hookSource, /audio\\.loop = true/);
});

test('the controller attempts autoplay and retries after a visitor interaction', () => {
  assert.match(hookSource, /if \\(preferenceRef\\.current\\.enabled\\) void play\\(\\)/);
  assert.match(hookSource, /addEventListener\\('pointerdown', onFirstInteraction/);
  assert.match(hookSource, /addEventListener\\('keydown', onFirstInteraction/);
});

test('ambient playback starts quietly and ducks while narration is active', () => {
  assert.match(hookSource, /const DEFAULT_VOLUME = 0\\.1/);
  assert.match(hookSource, /const DUCK_FACTOR = 0\\.22/);
  assert.match(hookSource, /narrationActive \\? DUCK_FACTOR : 1/);
});
