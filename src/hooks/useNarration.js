import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import narrationManifest from '../data/narrationManifest.json';
import { buildNarrationScript } from '../data/narration.js';

function getGeneratedAudioPath(locationId, language) {
  return narrationManifest.items?.[String(locationId)]?.[language] || '';
}

function detachAudio(audio, clearSource = false) {
  if (!audio) return;
  audio.pause();
  audio.onplay = null;
  audio.onended = null;
  audio.onerror = null;
  audio.ontimeupdate = null;
  audio.onloadedmetadata = null;
  if (clearSource) {
    audio.removeAttribute('src');
    audio.load();
  }
}

export function useNarration({ location, language, onComplete, onError, t }) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [source, setSource] = useState('');
  const [mode, setMode] = useState('idle');
  const [sceneKey, setSceneKey] = useState('');

  const audioRef = useRef(null);
  const requestRef = useRef(0);
  const modeRef = useRef('idle');
  const volumeRef = useRef(volume);
  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const loadingRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  const tRef = useRef(t);

  const script = useMemo(() => buildNarrationScript(location), [location]);
  const audioPath = useMemo(
    () => getGeneratedAudioPath(location?.id, language),
    [location?.id, language],
  );
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

  useEffect(() => { volumeRef.current = volume; if (audioRef.current) audioRef.current.volume = volume; }, [volume]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { tRef.current = t; }, [t]);

  const fail = useCallback((requestId, message) => {
    if (requestRef.current !== requestId) return;
    const failedMode = modeRef.current;
    detachAudio(audioRef.current, true);
    audioRef.current = null;
    speakingRef.current = false;
    pausedRef.current = false;
    loadingRef.current = false;
    setSpeaking(false);
    setPaused(false);
    setLoading(false);
    setError(message || tRef.current?.('narrationError') || 'Narration could not be played.');
    setSource('');
    if (failedMode === 'auto') onErrorRef.current?.();
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    detachAudio(audioRef.current, true);
    audioRef.current = null;
    modeRef.current = 'idle';
    speakingRef.current = false;
    pausedRef.current = false;
    loadingRef.current = false;
    setMode('idle');
    setSceneKey('');
    setSpeaking(false);
    setPaused(false);
    setLoading(false);
    setError('');
    setCurrentTime(0);
    setDuration(0);
    setSource('');
  }, []);

  const play = useCallback((playMode = 'manual') => {
    if (!location || !script.trim()) return false;

    requestRef.current += 1;
    const requestId = requestRef.current;
    detachAudio(audioRef.current, true);
    audioRef.current = null;

    const nextMode = playMode === 'auto' ? 'auto' : 'manual';
    const nextSceneKey = String(location.id) + ':' + language;
    modeRef.current = nextMode;
    speakingRef.current = false;
    pausedRef.current = false;
    loadingRef.current = false;
    setMode(nextMode);
    setSceneKey(nextSceneKey);
    setSpeaking(false);
    setPaused(false);
    setLoading(false);
    setError('');
    setCurrentTime(0);
    setDuration(0);
    setSource('');

    if (!audioPath) {
      fail(requestId, tRef.current?.('narrationMissing') || tRef.current?.('narrationError'));
      return false;
    }

    if (typeof window === 'undefined' || typeof window.Audio !== 'function') {
      fail(requestId, tRef.current?.('narrationUnsupported') || tRef.current?.('narrationError'));
      return false;
    }

    const audio = new window.Audio(audioPath);
    audio.preload = 'auto';
    audio.volume = volumeRef.current;
    audioRef.current = audio;
    setSource('generated');
    loadingRef.current = true;
    setLoading(true);

    audio.onloadedmetadata = () => {
      if (requestRef.current !== requestId) return;
      const nextDuration = Number.isFinite(audio.duration) ? audio.duration : 0;
      setDuration(nextDuration);
    };

    audio.ontimeupdate = () => {
      if (requestRef.current !== requestId) return;
      setCurrentTime(Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
    };

    audio.onplay = () => {
      if (requestRef.current !== requestId) return;
      speakingRef.current = true;
      pausedRef.current = false;
      loadingRef.current = false;
      setSpeaking(true);
      setPaused(false);
      setLoading(false);
    };

    audio.onended = () => {
      if (requestRef.current !== requestId) return;
      const completedMode = modeRef.current;
      const completedDuration = Number.isFinite(audio.duration) ? audio.duration : 0;
      audio.onplay = null;
      audio.onended = null;
      audio.onerror = null;
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audioRef.current = null;
      modeRef.current = 'idle';
      speakingRef.current = false;
      pausedRef.current = false;
      loadingRef.current = false;
      setMode('idle');
      setSpeaking(false);
      setPaused(false);
      setLoading(false);
      setCurrentTime(completedDuration);
      if (completedDuration > 0) setDuration(completedDuration);
      setSource('');
      if (completedMode === 'auto') onCompleteRef.current?.();
    };

    audio.onerror = () => {
      fail(requestId, tRef.current?.('narrationError'));
    };

    try {
      Promise.resolve(audio.play()).then(() => {
        if (requestRef.current !== requestId || audio.paused) return;
        speakingRef.current = true;
        pausedRef.current = false;
        loadingRef.current = false;
        setSpeaking(true);
        setPaused(false);
        setLoading(false);
      }).catch((playError) => {
        if (requestRef.current !== requestId) return;
        if (playError?.name === 'AbortError' && audio.paused && pausedRef.current) {
          loadingRef.current = false;
          setLoading(false);
          return;
        }
        fail(requestId, tRef.current?.('narrationError'));
      });
    } catch {
      fail(requestId, tRef.current?.('narrationError'));
      return false;
    }

    return true;
  }, [audioPath, fail, language, location, script]);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    speakingRef.current = false;
    pausedRef.current = true;
    loadingRef.current = false;
    setSpeaking(false);
    setPaused(true);
    setLoading(false);
  }, []);

  const resume = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return false;
    const requestId = requestRef.current;
    loadingRef.current = true;
    setLoading(true);
    try {
      Promise.resolve(audio.play()).then(() => {
        if (requestRef.current !== requestId || audio.paused) return;
        speakingRef.current = true;
        pausedRef.current = false;
        loadingRef.current = false;
        setSpeaking(true);
        setPaused(false);
        setLoading(false);
      }).catch((playError) => {
        if (requestRef.current !== requestId) return;
        if (playError?.name === 'AbortError' && audio.paused && pausedRef.current) {
          loadingRef.current = false;
          setLoading(false);
          return;
        }
        fail(requestId, tRef.current?.('narrationError'));
      });
    } catch {
      fail(requestId, tRef.current?.('narrationError'));
      return false;
    }
    return true;
  }, [fail]);

  const togglePlayback = useCallback(() => {
    if (speakingRef.current || loadingRef.current) {
      pause();
      return;
    }
    if (pausedRef.current) {
      resume();
      return;
    }
    play('manual');
  }, [pause, play, resume]);

  useEffect(() => () => {
    requestRef.current += 1;
    detachAudio(audioRef.current, true);
    audioRef.current = null;
  }, []);

  return {
    script,
    generatedAudio: Boolean(audioPath),
    source,
    speaking,
    paused,
    loading,
    mode,
    sceneKey,
    error,
    volume,
    setVolume,
    currentTime,
    duration,
    progress,
    togglePlayback,
    play,
    pause,
    resume,
    stop,
  };
}
