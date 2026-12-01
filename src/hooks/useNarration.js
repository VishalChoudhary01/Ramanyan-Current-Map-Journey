import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import narrationManifest from '../data/narrationManifest.json';
import { buildNarrationScript } from '../data/narration.js';

function getGeneratedAudioPath(locationId, language) {
  return narrationManifest.items?.[String(locationId)]?.[language] || '';
}

export function useNarration({
  location,
  language,
  autoNarrate,
  journeyPlaying,
  onPlaybackLock,
  onComplete,
  onError,
}) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [source, setSource] = useState('');

  const audioRef = useRef(null);
  const requestRef = useRef(0);
  const modeRef = useRef('manual');
  const volumeRef = useRef(volume);
  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const activeStoryKeyRef = useRef('');
  const onPlaybackLockRef = useRef(onPlaybackLock);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  const script = useMemo(() => buildNarrationScript(location), [location]);
  const generatedAudio = useMemo(
    () => getGeneratedAudioPath(location?.id, language),
    [location?.id, language],
  );

  useEffect(() => {
    volumeRef.current = volume;
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);
  useEffect(() => { onPlaybackLockRef.current = onPlaybackLock; }, [onPlaybackLock]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const finish = useCallback((requestId) => {
    if (requestRef.current !== requestId) return;
    const mode = modeRef.current;
    audioRef.current = null;
    speakingRef.current = false;
    pausedRef.current = false;
    setSpeaking(false);
    setPaused(false);
    setCurrentTime(0);
    setDuration(0);
    setSource('');
    onPlaybackLockRef.current?.(false);
    if (mode === 'auto') onCompleteRef.current?.();
  }, []);

  const fail = useCallback((requestId, message) => {
    if (requestRef.current !== requestId) return;
    const mode = modeRef.current;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    audioRef.current = null;
    speakingRef.current = false;
    pausedRef.current = false;
    setError(message);
    setSpeaking(false);
    setPaused(false);
    setSource('');
    setCurrentTime(0);
    setDuration(0);
    onPlaybackLockRef.current?.(false);
    // An automatic journey must stop on missing audio. Never skip a story
    // location or fall back to the device's synthetic voice.
    if (mode === 'auto') onErrorRef.current?.();
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
      audio.ontimeupdate = null;
      audio.onloadedmetadata = null;
      audio.removeAttribute('src');
      audio.load();
    }
    audioRef.current = null;
    modeRef.current = 'manual';
    speakingRef.current = false;
    pausedRef.current = false;
    setSpeaking(false);
    setPaused(false);
    setError('');
    setCurrentTime(0);
    setDuration(0);
    setSource('');
    onPlaybackLockRef.current?.(false);
  }, []);

  const start = useCallback((mode = 'manual') => {
    if (!script.trim() || !location) return false;

    const previousAudio = audioRef.current;
    if (previousAudio) {
      previousAudio.pause();
      previousAudio.onended = null;
      previousAudio.onerror = null;
      previousAudio.ontimeupdate = null;
      previousAudio.onloadedmetadata = null;
      previousAudio.removeAttribute('src');
      previousAudio.load();
    }
    audioRef.current = null;

    requestRef.current += 1;
    const requestId = requestRef.current;
    modeRef.current = mode;
    setError('');
    setCurrentTime(0);
    setDuration(0);

    if (!generatedAudio) {
      fail(
        requestId,
        language === 'hi'
          ? 'इस स्थान की प्राकृतिक आवाज़ की रिकॉर्डिंग अभी तैयार नहीं है। पुरानी उपकरण-आवाज़ नहीं चलाई जाएगी।'
          : 'The natural narration recording is not ready for this place yet. The old device voice will not be used.',
      );
      return false;
    }

    if (typeof window === 'undefined' || typeof window.Audio !== 'function') {
      fail(
        requestId,
        language === 'hi'
          ? 'इस उपकरण पर ऑडियो चलाने की सुविधा उपलब्ध नहीं है।'
          : 'Audio playback is not available in this browser.',
      );
      return false;
    }

    onPlaybackLockRef.current?.(true);
    const audio = new window.Audio(generatedAudio);
    audio.preload = 'auto';
    audio.volume = volumeRef.current;
    audioRef.current = audio;
    setSource('generated');

    audio.onloadedmetadata = () => {
      if (requestRef.current !== requestId) return;
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    audio.ontimeupdate = () => {
      if (requestRef.current === requestId) setCurrentTime(audio.currentTime || 0);
    };
    audio.onended = () => finish(requestId);
    audio.onerror = () => fail(
      requestId,
      language === 'hi'
        ? 'प्राकृतिक आवाज़ की रिकॉर्डिंग नहीं खुल सकी। कृपया बाद में फिर कोशिश करें।'
        : 'The natural narration recording could not be loaded. Please try again later.',
    );

    speakingRef.current = true;
    pausedRef.current = false;
    setSpeaking(true);
    setPaused(false);
    audio.play().catch(() => fail(
      requestId,
      language === 'hi'
        ? 'कथा की रिकॉर्डिंग नहीं चल सकी। कृपया दोबारा कोशिश करें।'
        : 'The story recording could not be played. Please try again.',
    ));
    return true;
  }, [fail, finish, generatedAudio, language, location, script]);

  const pauseCurrent = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    speakingRef.current = false;
    pausedRef.current = true;
    setSpeaking(false);
    setPaused(true);
  }, []);

  const resumeCurrent = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.play().then(() => {
      speakingRef.current = true;
      pausedRef.current = false;
      setSpeaking(true);
      setPaused(false);
    }).catch(() => {
      fail(requestRef.current, language === 'hi'
        ? 'कथा फिर से शुरू नहीं हो सकी।'
        : 'The story could not resume.');
    });
  }, [fail, language]);

  const togglePlayback = useCallback(() => {
    if (speakingRef.current) {
      pauseCurrent();
      return;
    }
    if (pausedRef.current) {
      resumeCurrent();
      return;
    }
    start('manual');
  }, [pauseCurrent, resumeCurrent, start]);

  useEffect(() => {
    if (!autoNarrate || !journeyPlaying || !location) return;
    const storyKey = String(location.id) + ':' + language;

    if (
      modeRef.current === 'auto'
      && activeStoryKeyRef.current === storyKey
      && (speakingRef.current || pausedRef.current)
    ) return;

    activeStoryKeyRef.current = storyKey;
    start('auto');
  }, [autoNarrate, journeyPlaying, location?.id, language, start]);

  useEffect(() => {
    if (!autoNarrate || modeRef.current !== 'auto') return;
    if (!journeyPlaying && speakingRef.current) {
      pauseCurrent();
    } else if (journeyPlaying && pausedRef.current) {
      resumeCurrent();
    }
  }, [autoNarrate, journeyPlaying, location?.id, language, pauseCurrent, resumeCurrent]);

  useEffect(() => {
    if (autoNarrate) return;
    activeStoryKeyRef.current = '';
    if (modeRef.current === 'auto') stop();
  }, [autoNarrate, stop]);

  useEffect(() => () => {
    requestRef.current += 1;
    audioRef.current?.pause();
  }, []);

  return {
    script,
    generatedAudio: Boolean(generatedAudio),
    source,
    speaking,
    paused,
    error,
    volume,
    setVolume,
    currentTime,
    duration,
    supported: Boolean(generatedAudio),
    togglePlayback,
    play: () => start('manual'),
    stop,
  };
}
