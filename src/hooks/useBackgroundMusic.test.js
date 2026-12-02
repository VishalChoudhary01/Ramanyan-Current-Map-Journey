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


test('successful playback ramps the Web Audio gain to the selected ambient volume', () => {
  assert.match(hookSource, /fadeTo\(currentTargetVolume\(\), userGesture \? 480 : 120\)/);
  assert.match(hookSource, /gain\.gain\.value = 0/);
});

test('mobile audio context setup is deferred to a real user gesture', () => {
  assert.match(hookSource, /if \(userGesture\) ensureAudioGraph\(\)/);
  assert.match(hookSource, /play\(\{ userGesture: true \}\)/);
});


test('automatic playback is attempted immediately and ambience is not user-toggleable', () => {
  const appSource = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const settingsSource = readFileSync(new URL('../components/overlays/PlaybackSettingsDialog.jsx', import.meta.url), 'utf8');
  const hookSource = readFileSync(new URL('./useBackgroundMusic.js', import.meta.url), 'utf8');

  assert.match(hookSource, /void play\(\);/);
  assert.match(hookSource, /volume: preference\.volume/);
  assert.doesNotMatch(hookSource, /setEnabled|toggle:/);
  assert.doesNotMatch(appSource, /ambient-toggle|ambientMusicOn/);
  assert.doesNotMatch(settingsSource, /ambientEnabled|onAmbientToggle|type="checkbox".*ambientMusic/);
  assert.match(settingsSource, /setting-row--ambient-volume/);
});

test('the loader forwards touch and pointer gestures to unlock mobile audio', () => {
  const loaderSource = readFileSync(new URL('../components/overlays/IntroLoader.jsx', import.meta.url), 'utf8');
  const appSource = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');

  assert.match(loaderSource, /onPointerDownCapture=\{onUnlockAudio\}/);
  assert.match(loaderSource, /onTouchStartCapture=\{onUnlockAudio\}/);
  assert.match(appSource, /onUnlockAudio=\{backgroundMusic\.unlockFromIntro\}/);
  assert.match(hookSource, /play\(\{ userGesture: true \}\)/);
});

test('mobile theme control remains circular and right aligned', () => {
  const appSource = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const cssSource = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

  assert.match(appSource, /className="mobile-theme-toggle"/);
  assert.match(cssSource, /\.mobile-theme-toggle[\s\S]*border-radius: 50%/);
});
