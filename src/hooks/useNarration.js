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

  for (const value of sentences) {
    const sentence = value.trim();
    if (!sentence) continue;

    const words = sentence.length > maxLength ? sentence.split(/\s+/u) : [sentence];
    for (const word of words) {
      const candidate = current ? current + ' ' + word : word;
      if (candidate.length > maxLength && current) {
        chunks.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }

    // Keep sentence boundaries as distinct speech units for natural pacing.
    if (current && /[.!?।॥]$/u.test(sentence)) {
      chunks.push(current);
      current = '';
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function getGeneratedAudioPath(locationId, language) {
  return narrationManifest.items?.[String(locationId)]?.[language] || '';
}

function getLanguageVoice(voices, language) {
  const locale = localeByLanguage[language] || 'en-IN';
  return voices.find((voice) => voice.lang?.toLowerCase() === locale.toLowerCase())
    || voices.find((voice) => voice.lang?.toLowerCase().startsWith(language))
    || null;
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
    const refresh = () => {
      const available = synthesis.getVoices();
      voicesRef.current = available;
      setVoices(available);
    };
    refresh();
    synthesis.addEventListener?.('voiceschanged', refresh);
    synthesis.onvoiceschanged = refresh;
    return () => {
      synthesis.removeEventListener?.('voiceschanged', refresh);
      if (synthesis.onvoiceschanged === refresh) synthesis.onvoiceschanged = null;
    };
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

    const synthesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (synthesis && (utteranceRef.current || synthesis.speaking || synthesis.paused)) {
      synthesis.cancel();
    }
    utteranceRef.current = null;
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

    const synthesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
    const activeAudio = audioRef.current;
    const hadActiveSpeech = Boolean(
      utteranceRef.current || synthesis?.speaking || synthesis?.paused
    );

    // Clear only an existing narration. A fresh Play must not call cancel(),
    // because some browsers discard a new utterance queued immediately after it.
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.ontimeupdate = null;
      activeAudio.onloadedmetadata = null;
      activeAudio.removeAttribute('src');
      activeAudio.load();
    }
    audioRef.current = null;
    if (synthesis && hadActiveSpeech) synthesis.cancel();
    utteranceRef.current = null;

    requestRef.current += 1;
    const requestId = requestRef.current;
    modeRef.current = mode;
    fallbackStartedRef.current = false;
    setError('');
    setCurrentTime(0);
    setDuration(0);
    onPlaybackLockRef.current?.(true);

    const failPlayback = (message) => fail(requestId, message);

    const startDeviceSpeech = () => {
      if (requestRef.current !== requestId || fallbackStartedRef.current) return;
      fallbackStartedRef.current = true;

      const speech = typeof window !== 'undefined' ? window.speechSynthesis : null;
      if (!speech || typeof window.SpeechSynthesisUtterance !== 'function') {
        failPlayback(language === 'hi'
          ? 'इस ब्राउज़र में आवाज़ सुनाने की सुविधा उपलब्ध नहीं है। किसी ऐसे ब्राउज़र में खोलें जिसमें आवाज़ चल सके।'
          : 'Voice playback is not available in this browser. Open the journey in a browser with speech support.');
        return;
      }

      const availableVoices = speech.getVoices();
      if (availableVoices.length) {
        voicesRef.current = availableVoices;
        setVoices(availableVoices);
      }

      // Prefer a matching Indian voice, but do not reject playback just because
      // the browser reports an incomplete voice list. Let the OS resolve hi-IN /
      // en-IN from the utterance language when an exact match is not exposed.
      const preferredVoice = getLanguageVoice(voicesRef.current, language);

      const chunks = splitSpeechText(script);
      if (!chunks.length) {
        failPlayback(language === 'hi' ? 'इस स्थान की कथा उपलब्ध नहीं है।' : 'There is no narration text for this place.');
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
        utterance.lang = localeByLanguage[language] || 'en-IN';
        utterance.rate = language === 'hi' ? 0.91 : 0.95;
        utterance.pitch = 1;
        utterance.volume = volumeRef.current;
        if (preferredVoice) utterance.voice = preferredVoice;

        utterance.onstart = () => {
          if (requestRef.current !== requestId) return;
          speakingRef.current = true;
          pausedRef.current = false;
          setSpeaking(true);
          setPaused(false);
          setError('');
        };
        utterance.onend = () => {
          if (requestRef.current === requestId) speakChunk(index + 1);
        };
        utterance.onerror = (event) => {
          if (requestRef.current !== requestId || ['canceled', 'interrupted'].includes(event.error)) return;
          failPlayback(language === 'hi'
            ? 'आवाज़ शुरू नहीं हो सकी। दोबारा सुनने की कोशिश करें या उपकरण में हिन्दी आवाज़ जोड़ें।'
            : 'The voice could not start. Try again or add a voice in your device settings.');
        };

        utteranceRef.current = utterance;
        try {
          speech.speak(utterance);
        } catch {
          failPlayback(language === 'hi'
            ? 'आवाज़ शुरू नहीं हो सकी। कृपया दोबारा कोशिश करें।'
            : 'The voice could not start. Please try again.');
        }
      };

      // Only defer after cancelling a previous utterance. Fresh playback stays
      // synchronous with the visitor's click, preserving browser user activation.
      if (hadActiveSpeech) window.setTimeout(() => speakChunk(0), 60);
      else speakChunk(0);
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
      audio.play().catch(startDeviceSpeech);
      return true;
    }

    startDeviceSpeech();
    return true;
  }, [fail, finish, generatedAudio, language, location, script]);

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
        fail(requestRef.current, language === 'hi' ? 'कथा फिर से शुरू नहीं हो सकी।' : 'The story could not resume.');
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
    if (typeof window !== 'undefined') {
      window.speechSynthesis?.cancel();
    }
  }, []);

  const voiceName = getLanguageVoice(voices, language)?.name || '';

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
      (typeof window.SpeechSynthesisUtterance === 'function' && Boolean(window.speechSynthesis))
      || Boolean(generatedAudio)
    ),
    togglePlayback,
    play: () => start('manual'),
    stop,
  };
}
