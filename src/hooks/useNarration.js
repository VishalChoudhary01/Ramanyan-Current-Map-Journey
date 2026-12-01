import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import narrationManifest from '../data/narrationManifest.json';
import { buildNarrationScript } from '../data/narration.js';

const localeByLanguage = {
  en: 'en-IN',
  hi: 'hi-IN',
};

function splitSpeechText(text, maxLength = 220) {
  const sentences = text.match(/[^.!?।॥]+[.!?।॥]?/gu) || [text];
  const chunks = [];
  let current = '';

  for (const sentenceValue of sentences) {
    const sentence = sentenceValue.trim();
    if (!sentence) continue;

    if (sentence.length > maxLength) {
      const words = sentence.split(/\s+/u);
      for (const word of words) {
        const candidate = current ? current + ' ' + word : word;
        if (candidate.length > maxLength && current) {
          chunks.push(current);
          current = word;
        } else {
          current = candidate;
        }
      }
      continue;
    }

    const candidate = current ? current + ' ' + sentence : sentence;
    if (candidate.length > maxLength && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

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
  const [voices, setVoices] = useState([]);
  const [volume, setVolume] = useState(0.9);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [source, setSource] = useState('');

  const audioRef = useRef(null);
  const utteranceRef = useRef(null);
  const requestRef = useRef(0);
  const modeRef = useRef('manual');
  const volumeRef = useRef(volume);
  const voicesRef = useRef(voices);
  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const activeStoryKeyRef = useRef('');
  const onPlaybackLockRef = useRef(onPlaybackLock);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  const fallbackStartedRef = useRef(false);

  const script = useMemo(() => buildNarrationScript(location), [location]);
  const generatedAudio = useMemo(
    () => getGeneratedAudioPath(location?.id, language),
    [location?.id, language],
  );

  useEffect(() => {
    volumeRef.current = volume;
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);
  useEffect(() => { voicesRef.current = voices; }, [voices]);
  useEffect(() => { onPlaybackLockRef.current = onPlaybackLock; }, [onPlaybackLock]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { speakingRef.current = speaking; }, [speaking]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    const synthesis = window.speechSynthesis;
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener?.('voiceschanged', refresh);
    return () => synthesis.removeEventListener?.('voiceschanged', refresh);
  }, []);

  const finish = useCallback((requestId) => {
    if (requestRef.current !== requestId) return;
    const mode = modeRef.current;
    audioRef.current = null;
    utteranceRef.current = null;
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
    audioRef.current?.pause();
    audioRef.current = null;
    utteranceRef.current = null;
    speakingRef.current = false;
    pausedRef.current = false;
    setError(message);
    setSpeaking(false);
    setPaused(false);
    setSource('');
    onPlaybackLockRef.current?.(false);

    // Do not silently skip story places when narration cannot be played.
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
    utteranceRef.current = null;
    window.speechSynthesis?.cancel();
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

    stop();
    requestRef.current += 1;
    const requestId = requestRef.current;
    modeRef.current = mode;
    fallbackStartedRef.current = false;
    setError('');
    setCurrentTime(0);
    setDuration(0);
    onPlaybackLockRef.current?.(true);

    const startDeviceSpeech = () => {
      if (requestRef.current !== requestId || fallbackStartedRef.current) return;
      fallbackStartedRef.current = true;

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.ontimeupdate = null;
        audioRef.current.onloadedmetadata = null;
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
        audioRef.current = null;
      }

      const synthesis = window.speechSynthesis;
      if (!synthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
        fail(requestId, language === 'hi'
          ? 'इस ब्राउज़र में आवाज़ सुनाने की सुविधा उपलब्ध नहीं है।'
          : 'Voice playback is not supported in this browser.');
        return;
      }

      const chunks = splitSpeechText(script);
      const locale = localeByLanguage[language] || 'en-IN';
      const preferredVoice = voicesRef.current.find((voice) => (
        voice.lang?.toLowerCase() === locale.toLowerCase()
      )) || voicesRef.current.find((voice) => (
        voice.lang?.toLowerCase().startsWith(language)
      ));

      if (voicesRef.current.length && !preferredVoice) {
        fail(requestId, language === 'hi'
          ? 'इस उपकरण पर हिन्दी की आवाज़ उपलब्ध नहीं है। उपकरण की सेटिंग में हिन्दी आवाज़ जोड़ें या दूसरा ब्राउज़र आज़माएँ।'
          : 'An Indian English voice is not available on this device.');
        return;
      }

      setSource('device');
      speakingRef.current = true;
      pausedRef.current = false;
      setSpeaking(true);
      setPaused(false);

      const speakChunk = (index) => {
        if (requestRef.current !== requestId) return;
        if (index >= chunks.length) {
          finish(requestId);
          return;
        }

        const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = locale;
        utterance.rate = language === 'hi' ? 0.91 : 0.95;
        utterance.pitch = 1;
        utterance.volume = volumeRef.current;
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.onstart = () => {
          if (requestRef.current === requestId) {
            speakingRef.current = true;
            pausedRef.current = false;
            setSpeaking(true);
            setPaused(false);
          }
        };
        utterance.onend = () => speakChunk(index + 1);
        utterance.onerror = (event) => {
          if (requestRef.current !== requestId || ['canceled', 'interrupted'].includes(event.error)) return;
          fail(requestId, language === 'hi'
            ? 'इस उपकरण की आवाज़ पूरी कथा नहीं सुना सकी। तैयार की गई रिकॉर्डिंग उपलब्ध होने पर उसका उपयोग करें।'
            : 'The device voice could not finish this story. A generated narration track is recommended.');
        };

        utteranceRef.current = utterance;
        synthesis.speak(utterance);
      };

      synthesis.cancel();
      speakChunk(0);
    };

    if (generatedAudio && typeof window !== 'undefined' && typeof window.Audio === 'function') {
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
      audio.onerror = startDeviceSpeech;
      speakingRef.current = true;
      pausedRef.current = false;
      setSpeaking(true);
      setPaused(false);
      audio.play().catch(() => startDeviceSpeech());
      return true;
    }

    startDeviceSpeech();
    return true;
  }, [fail, finish, generatedAudio, language, location, script, stop]);

  const pauseCurrent = useCallback(() => {
    if (audioRef.current) audioRef.current.pause();
    else window.speechSynthesis?.pause();
    speakingRef.current = false;
    pausedRef.current = true;
    setSpeaking(false);
    setPaused(true);
  }, []);

  const resumeCurrent = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.play().then(() => {
        speakingRef.current = true;
        pausedRef.current = false;
        setSpeaking(true);
        setPaused(false);
      }).catch(() => {
        const requestId = requestRef.current;
        fail(requestId, language === 'hi' ? 'कथा फिर से शुरू नहीं हो सकी।' : 'The story could not resume.');
      });
    } else if (window.speechSynthesis) {
      window.speechSynthesis.resume();
      speakingRef.current = true;
      pausedRef.current = false;
      setSpeaking(true);
      setPaused(false);
    }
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

  // Starting automatic narration and pausing/resuming the map are independent:
  // the location's audio remains mounted while the journey is paused.
  useEffect(() => {
    if (!autoNarrate || !journeyPlaying || !location) return;
    const storyKey = String(location.id) + ':' + language;

    if (
      modeRef.current === 'auto'
      && activeStoryKeyRef.current === storyKey
      && (speakingRef.current || pausedRef.current)
    ) {
      return;
    }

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
    window.speechSynthesis?.cancel();
  }, []);

  const voiceName = voices.find((voice) => (
    voice.lang?.toLowerCase().startsWith(language)
  ))?.name || '';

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
    voiceName,
    supported: typeof window !== 'undefined' && (
      'speechSynthesis' in window || Boolean(generatedAudio)
    ),
    togglePlayback,
    play: () => start('manual'),
    stop,
  };
}
