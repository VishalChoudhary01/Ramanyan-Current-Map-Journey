import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const audioAssetUrl = new URL('../../public/audio/bgm/indian-tanpura.mp3', import.meta.url);
const hookSource = readFileSync(new URL('./useBackgroundMusic.js', import.meta.url), 'utf8');

test('the selected local tanpura recording is present and has an MP3 signature', () => {
  const audio = readFileSync(audioAssetUrl);
  const hasId3Header = audio.subarray(0, 3).toString('ascii') === 'ID3';
  const hasMpegFrameHeader = audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
  assert.ok(audio.length > 512 * 1024);
  assert.ok(hasId3Header || hasMpegFrameHeader);
});

test('the soundtrack loops and attempts autoplay on page load', () => {
  assert.match(hookSource, /const AUDIO_SOURCE = '\/audio\/bgm\/indian-tanpura\.mp3'/);
  assert.match(hookSource, /audio\.loop = true/);
  assert.match(hookSource, /if \(preferenceRef\.current\.enabled\) void play\(\)/);
});

test('the first pointer, touch or click anywhere attempts playback in the user gesture', () => {
  assert.match(hookSource, /window\.addEventListener\('pointerdown', onFirstInteraction, true\)/);
  assert.match(hookSource, /window\.addEventListener\('touchstart', onFirstInteraction, \{ capture: true, passive: true \}\)/);
  assert.match(hookSource, /window\.addEventListener\('click', onFirstInteraction, true\)/);
  assert.match(hookSource, /void play\(\{ userGesture: true \}\)\.then/);
  assert.match(hookSource, /ensureAudioGraph\(\)/);
});

test('ambient sound defaults on, but remembers a visitor turning it off', () => {
  assert.match(hookSource, /enabled: saved\?\.enabled !== false/);
  assert.match(hookSource, /localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(preference\)\)/);
  assert.match(hookSource, /const toggle = useCallback/);
  assert.match(hookSource, /if \(nextEnabled\) void play/);
  assert.match(hookSource, /else stop\(\)/);
});

test('ambient playback starts quietly and ducks during narration', () => {
  assert.match(hookSource, /const DEFAULT_VOLUME = 0\.1/);
  assert.match(hookSource, /const DUCK_FACTOR = 0\.22/);
  assert.match(hookSource, /narrationActiveRef\.current \? DUCK_FACTOR : 1/);
});

test('the optional sound control is inside the map tools, not the header', () => {
  const appSource = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const cssSource = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
  assert.match(appSource, /<div className="map-tools"[^>]*>[\s\S]*?className=\{backgroundMusic\.enabled && backgroundMusic\.playing \? 'ambient-toggle is-on' : 'ambient-toggle'\}/);
  assert.match(appSource, /onClick=\{backgroundMusic\.toggle\}/);
  assert.doesNotMatch(appSource, /ambient-toggle--mobile|onUnlockAudio/);
  assert.match(cssSource, /\.ambient-toggle\.is-on/);
});
