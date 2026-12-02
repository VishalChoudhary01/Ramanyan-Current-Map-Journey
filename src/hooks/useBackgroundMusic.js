import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'ramayana-ambient-music-v1';
const DEFAULT_VOLUME = 0.1;
const DUCK_FACTOR = 0.22;

function readPreference() {
  if (typeof window === 'undefined') return { enabled: true, volume: DEFAULT_VOLUME };
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      enabled: saved?.enabled !== false,
      volume: Number.isFinite(saved?.volume) ? Math.min(0.25, Math.max(0, saved.volume)) : DEFAULT_VOLUME,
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
  const fadeRef = useRef(null);
  const stopRef = useRef(null);
  const audioContextRef = useRef(null);
  const gainRef = useRef(null);
  const sourceRef = useRef(null);
  const preferenceRef = useRef(preference);
  const narrationRef = useRef(narrationActive);

  useEffect(() => { preferenceRef.current = preference; }, [preference]);
  useEffect(() => { narrationRef.current = narrationActive; }, [narrationActive]);

  const targetVolume = useCallback(() => (
    preferenceRef.current.volume * (narrationRef.current ? DUCK_FACTOR : 1)
  ), []);

  const fadeTo = useCallback((target, duration = 420) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRef.current) window.clearInterval(fadeRef.current);
    const gain = gainRef.current;
    const start = gain ? gain.gain.value : audio.volume;
    const startedAt = performance.now();
    fadeRef.current = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.max(0, Math.min(1, start + (target - start) * eased));
      if (gain) gain.gain.value = nextValue;
      else audio.volume = nextValue;
      if (progress >= 1) {
        window.clearInterval(fadeRef.current);
        fadeRef.current = null;
      }
    }, 32);
  }, []);

  const play = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !preferenceRef.current.enabled) return false;
    try {
      if (stopRef.current) window.clearTimeout(stopRef.current);
      if (!audioContextRef.current && typeof window !== 'undefined' && window.AudioContext) {
        const context = new window.AudioContext();
        const gain = context.createGain();
        const source = context.createMediaElementSource(audio);
        source.connect(gain);
        gain.connect(context.destination);
        gain.gain.value = 0;
        audio.volume = 1;
        audioContextRef.current = context;
        gainRef.current = gain;
        sourceRef.current = source;
      }
      if (audioContextRef.current?.state === 'suspended') await audioContextRef.current.resume();
      await audio.play();
      setPlaying(true);
      setStatus('ready');
      fadeTo(targetVolume(), 650);
      return true;
    } catch (error) {
      setStatus(error?.name === 'NotAllowedError' ? 'blocked' : 'unavailable');
      return false;
    }
  }, [fadeTo, targetVolume]);

  const pause = useCallback(() => {
    if (fadeRef.current) window.clearInterval(fadeRef.current);
    if (stopRef.current) window.clearTimeout(stopRef.current);
    fadeTo(0, 260);
    stopRef.current = window.setTimeout(() => {
      audioRef.current?.pause();
      setPlaying(false);
      stopRef.current = null;
    }, 280);
  }, [fadeTo]);

  const toggle = useCallback(async () => {
    const currentEnabled = preferenceRef.current.enabled;
    if (currentEnabled && !playing) {
      await play();
      return;
    }
    const nextEnabled = !currentEnabled;
    preferenceRef.current = { ...preferenceRef.current, enabled: nextEnabled };
    setPreference((current) => ({ ...current, enabled: nextEnabled }));
    if (!nextEnabled) {
      pause();
      return;
    }
    await play();
  }, [pause, play, playing]);

  const setVolume = useCallback((volume) => {
    const safeVolume = Math.min(0.25, Math.max(0, Number(volume) || 0));
    preferenceRef.current = { ...preferenceRef.current, volume: safeVolume };
    setPreference((current) => ({ ...current, volume: safeVolume }));
  }, []);

  useEffect(() => {
    const audio = new Audio('/audio/indian-tanpura-313494.mp3');
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;
    audioRef.current = audio;
    const onCanPlay = () => setStatus('ready');
    const onError = () => setStatus('unavailable');
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('error', onError);

    if (preferenceRef.current.enabled) play();

    return () => {
      if (fadeRef.current) window.clearInterval(fadeRef.current);
      if (stopRef.current) window.clearTimeout(stopRef.current);
      audio.pause();
      audioContextRef.current?.close();
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('error', onError);
      audioRef.current = null;
    };
  }, [play]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preference)); } catch { /* storage may be unavailable */ }
    if (preference.enabled && playing) fadeTo(targetVolume(), 420);
  }, [fadeTo, playing, preference, targetVolume]);

  useEffect(() => {
    if (!preference.enabled || !playing) return;
    fadeTo(preference.volume * (narrationActive ? DUCK_FACTOR : 1), narrationActive ? 360 : 650);
  }, [fadeTo, narrationActive, playing, preference.enabled, preference.volume]);

  return { enabled: preference.enabled, volume: preference.volume, playing, status, toggle, setVolume, retry: play };
}
