import { useCallback, useEffect, useRef, useState } from 'react';

const AUDIO_SOURCE = '/audio/bgm/indian-tanpura.mp3';
const STORAGE_KEY = 'ramayana-ambient-music-v1';
const DEFAULT_VOLUME = 0.1;
const MAX_VOLUME = 0.25;
const DUCK_FACTOR = 0.22;

function clampVolume(value) {
  return Math.min(MAX_VOLUME, Math.max(0, Number(value) || 0));
}

function readPreference() {
  if (typeof window === 'undefined') return { volume: DEFAULT_VOLUME };

  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      volume: Number.isFinite(saved?.volume) ? clampVolume(saved.volume) : DEFAULT_VOLUME,
    };
  } catch {
    return { volume: DEFAULT_VOLUME };
  }
}

export function useBackgroundMusic({ narrationActive = false } = {}) {
  const [preference, setPreference] = useState(readPreference);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState('loading');

  const audioRef = useRef(null);
  const audioContextRef = useRef(null);
  const gainRef = useRef(null);
  const sourceRef = useRef(null);
  const fadeRef = useRef(null);
  const playPromiseRef = useRef(null);
  const preferenceRef = useRef(preference);
  const narrationActiveRef = useRef(narrationActive);
  const lastGestureAtRef = useRef(0);
  const hasPlaybackStartedRef = useRef(false);

  useEffect(() => { preferenceRef.current = preference; }, [preference]);
  useEffect(() => { narrationActiveRef.current = narrationActive; }, [narrationActive]);

  const currentTargetVolume = useCallback(() => (
    clampVolume(preferenceRef.current.volume) * (narrationActiveRef.current ? DUCK_FACTOR : 1)
  ), []);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audioContextRef.current || typeof window === 'undefined') return;

    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      const context = new AudioContextConstructor();
      const source = context.createMediaElementSource(audio);
      const gain = context.createGain();

      source.connect(gain);
      gain.connect(context.destination);
      gain.gain.value = 0;
      audio.volume = 1;

      audioContextRef.current = context;
      sourceRef.current = source;
      gainRef.current = gain;
    } catch {
      // Native media-volume playback remains available when Web Audio is unavailable.
      audio.volume = currentTargetVolume();
    }
  }, [currentTargetVolume]);

  const fadeTo = useCallback((target, duration = 420) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (fadeRef.current) window.clearInterval(fadeRef.current);

    const gain = gainRef.current?.gain;
    const start = gain ? gain.value : audio.volume;
    const startedAt = performance.now();

    if (duration <= 0) {
      if (gain) gain.value = target;
      else audio.volume = target;
      return;
    }

    fadeRef.current = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.max(0, Math.min(1, start + (target - start) * eased));

      if (gain) gain.value = nextValue;
      else audio.volume = nextValue;

      if (progress >= 1) {
        window.clearInterval(fadeRef.current);
        fadeRef.current = null;
      }
    }, 32);
  }, []);

  const play = useCallback(async ({ userGesture = false } = {}) => {
    const audio = audioRef.current;
    if (!audio) return false;
    if (playPromiseRef.current && !userGesture) return playPromiseRef.current;

    const playTask = (async () => {
      try {
        // On mobile, create/resume Web Audio directly in the loader's gesture
        // handler. On desktop, native audio can autoplay when browser policy allows.
        if (userGesture) ensureAudioGraph();

        const context = audioContextRef.current;
        if (!context) audio.volume = currentTargetVolume();

        const resumePromise = context?.state === 'suspended' ? context.resume() : null;
        const mediaPromise = audio.paused ? audio.play() : Promise.resolve();
        await Promise.all([resumePromise, mediaPromise].filter(Boolean));

        if (context && context.state !== 'running') {
          const blockedError = new Error('Audio playback is waiting for browser permission.');
          blockedError.name = 'NotAllowedError';
          throw blockedError;
        }

        hasPlaybackStartedRef.current = true;
        setPlaying(true);
        setStatus('ready');
        fadeTo(currentTargetVolume(), userGesture ? 480 : 120);
        return true;
      } catch (error) {
        setPlaying(false);
        const blocked = error?.name === 'NotAllowedError'
          || audioContextRef.current?.state === 'suspended';
        setStatus(blocked ? 'blocked' : 'unavailable');
        if (!audio.paused) audio.pause();
        return false;
      }
    })();

    playPromiseRef.current = playTask;
    try {
      return await playTask;
    } finally {
      if (playPromiseRef.current === playTask) playPromiseRef.current = null;
    }
  }, [currentTargetVolume, ensureAudioGraph, fadeTo]);

  const unlockFromIntro = useCallback(() => {
    const now = Date.now();
    // Pointer and touch events can describe the same physical tap on some
    // browsers. Avoid creating two media playback requests for that one gesture.
    if (now - lastGestureAtRef.current < 700) return;
    lastGestureAtRef.current = now;
    void play({ userGesture: true });
  }, [play]);

  const setVolume = useCallback((volume) => {
    const nextVolume = clampVolume(volume);
    preferenceRef.current = { volume: nextVolume };
    setPreference({ volume: nextVolume });
  }, []);

  useEffect(() => {
    const audio = new Audio(AUDIO_SOURCE);
    audio.loop = true;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.volume = DEFAULT_VOLUME;
    audioRef.current = audio;

    const onCanPlay = () => {
      setStatus((current) => current === 'blocked' ? current : 'ready');
    };
    const onPlaying = () => {
      setPlaying(true);
      hasPlaybackStartedRef.current = true;
      setStatus('ready');
    };
    const onPause = () => setPlaying(false);
    const onError = () => {
      setPlaying(false);
      setStatus('unavailable');
    };

    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && hasPlaybackStartedRef.current && audio.paused) {
        void play();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    audio.load();
    // First attempt: browsers that permit audible autoplay begin immediately.
    // If blocked, the IntroLoader touch/pointer handler calls unlockFromIntro.
    void play();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (fadeRef.current) window.clearInterval(fadeRef.current);

      audio.pause();
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);

      if (audioRef.current === audio) audioRef.current = null;
      playPromiseRef.current = null;
      void audioContextRef.current?.close().catch(() => {});
      audioContextRef.current = null;
      gainRef.current = null;
      sourceRef.current = null;
    };
  }, [play]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ volume: preference.volume }));
    } catch {
      // Local storage can be unavailable in private or restricted browsing modes.
    }

    if (playing) {
      fadeTo(currentTargetVolume(), narrationActive ? 360 : 650);
    }
  }, [currentTargetVolume, fadeTo, narrationActive, playing, preference]);

  return {
    volume: preference.volume,
    playing,
    status,
    setVolume,
    unlockFromIntro,
  };
}
