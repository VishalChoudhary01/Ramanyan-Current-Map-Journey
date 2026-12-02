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
  if (typeof window === 'undefined') return { enabled: true, volume: DEFAULT_VOLUME };

  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      enabled: saved?.enabled !== false,
      volume: Number.isFinite(saved?.volume) ? clampVolume(saved.volume) : DEFAULT_VOLUME,
    };
  } catch {
    return { enabled: true, volume: DEFAULT_VOLUME };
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
  const stopRef = useRef(null);
  const playPromiseRef = useRef(null);
  const preferenceRef = useRef(preference);
  const narrationActiveRef = useRef(narrationActive);
  const hasUserInteractedRef = useRef(false);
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
      // Native media-volume playback remains available if Web Audio is unsupported.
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
    if (!audio || !preferenceRef.current.enabled) return false;
    if (playPromiseRef.current && !userGesture) return playPromiseRef.current;

    if (stopRef.current) {
      window.clearTimeout(stopRef.current);
      stopRef.current = null;
    }

    const playTask = (async () => {
      try {
        // Create/resume Web Audio only inside a genuine visitor interaction.
        // This preserves the user-activation window on iOS Safari and Chrome.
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

        // The gain starts at zero to avoid a loud onset. Ramp it to the chosen
        // ambient level after playback succeeds; otherwise the stream is silent.
        fadeTo(currentTargetVolume(), userGesture ? 480 : 120);
        return true;
      } catch (error) {
        setPlaying(false);

        if (!preferenceRef.current.enabled) {
          audio.pause();
          return false;
        }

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

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (stopRef.current) window.clearTimeout(stopRef.current);
    fadeTo(0, 260);

    stopRef.current = window.setTimeout(() => {
      audio.pause();
      setPlaying(false);
      stopRef.current = null;
    }, 280);
  }, [fadeTo]);

  const setEnabled = useCallback((enabled) => {
    const nextEnabled = Boolean(enabled);
    preferenceRef.current = { ...preferenceRef.current, enabled: nextEnabled };
    setPreference((current) => ({ ...current, enabled: nextEnabled }));

    if (nextEnabled) void play({ userGesture: true });
    else pause();
  }, [pause, play]);

  const toggle = useCallback(() => {
    setEnabled(!preferenceRef.current.enabled);
  }, [setEnabled]);

  const setVolume = useCallback((volume) => {
    const nextVolume = clampVolume(volume);
    preferenceRef.current = { ...preferenceRef.current, volume: nextVolume };
    setPreference((current) => ({ ...current, volume: nextVolume }));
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

    const removeFirstInteractionListeners = () => {
      window.removeEventListener('pointerdown', onFirstInteraction, true);
      window.removeEventListener('keydown', onFirstInteraction, true);
      window.removeEventListener('touchstart', onFirstInteraction, true);
    };

    const onFirstInteraction = (event) => {
      if (hasUserInteractedRef.current) return;
      hasUserInteractedRef.current = true;
      removeFirstInteractionListeners();

      const target = event.target;
      const isAmbientControl = typeof Element !== 'undefined'
        && target instanceof Element
        && target.closest('.ambient-toggle, .setting-row--ambient');

      if (!isAmbientControl && preferenceRef.current.enabled) {
        void play({ userGesture: true });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (
        preferenceRef.current.enabled
        && hasPlaybackStartedRef.current
        && (audio.paused || audioContextRef.current?.state === 'suspended')
      ) {
        void play();
      }
    };

    window.addEventListener('pointerdown', onFirstInteraction, true);
    window.addEventListener('keydown', onFirstInteraction, true);
    window.addEventListener('touchstart', onFirstInteraction, true);
    document.addEventListener('visibilitychange', onVisibilityChange);

    audio.load();
    if (preferenceRef.current.enabled) void play();

    return () => {
      removeFirstInteractionListeners();
      document.removeEventListener('visibilitychange', onVisibilityChange);

      if (fadeRef.current) window.clearInterval(fadeRef.current);
      if (stopRef.current) window.clearTimeout(stopRef.current);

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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preference));
    } catch {
      // Local storage can be unavailable in private or restricted browsing modes.
    }

    if (preference.enabled && playing) {
      fadeTo(currentTargetVolume(), narrationActive ? 360 : 650);
    }
  }, [currentTargetVolume, fadeTo, narrationActive, playing, preference]);

  return { enabled: preference.enabled, volume: preference.volume, playing, status, toggle, setEnabled, setVolume, retry: play };
}
