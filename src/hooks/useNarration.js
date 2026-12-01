import { useCallback, useEffect, useRef, useState } from 'react';

function getSpeechApi() {
  if (typeof window === 'undefined') return null;
  return window.speechSynthesis || null;
}

export function useNarration({ text, language }) {
  const [autoNarrate, setAutoNarrate] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState('');
  const [voices, setVoices] = useState([]);
  const [volume, setVolume] = useState(0.9);
  const volumeRef = useRef(volume);
  const utteranceRef = useRef(null);
  const requestRef = useRef(0);

  useEffect(() => { volumeRef.current = volume; }, [volume]);

  useEffect(() => {
    const synthesis = getSpeechApi();
    if (!synthesis) return undefined;

    const updateVoices = () => setVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener?.('voiceschanged', updateVoices);
    synthesis.onvoiceschanged = updateVoices;

    return () => {
      synthesis.removeEventListener?.('voiceschanged', updateVoices);
      if (synthesis.onvoiceschanged === updateVoices) synthesis.onvoiceschanged = null;
    };
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    getSpeechApi()?.cancel();
    utteranceRef.current = null;
    setSpeaking(false);
    setPaused(false);
    setError('');
  }, []);

  const speak = useCallback((spokenText = text) => {
    const synthesis = getSpeechApi();
    if (!synthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
      setError(language === 'hi'
        ? 'इस ब्राउज़र में आवाज़ सुनाने की सुविधा उपलब्ध नहीं है।'
        : 'Voice playback is not supported in this browser.');
      return false;
    }

    if (!spokenText?.trim()) return false;

    const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
    const shortLanguage = language === 'hi' ? 'hi' : 'en';
    const matchingVoice = voices.find((voice) => voice.lang?.toLowerCase() === locale.toLowerCase())
      || (language === 'en' ? voices.find((voice) => voice.lang?.toLowerCase().startsWith('en-in')) : null)
      || voices.find((voice) => voice.lang?.toLowerCase().startsWith(shortLanguage));

    if (voices.length && !matchingVoice) {
      setError(language === 'hi'
        ? 'इस उपकरण पर हिन्दी की आवाज़ उपलब्ध नहीं है। उपकरण की सेटिंग में हिन्दी आवाज़ जोड़ें या दूसरा ब्राउज़र आज़माएँ।'
        : 'An English voice is not available on this device.');
      setSpeaking(false);
      setPaused(false);
      return false;
    }

    requestRef.current += 1;
    const requestId = requestRef.current;
    synthesis.cancel();

    const utterance = new window.SpeechSynthesisUtterance(spokenText);
    utterance.lang = locale;
    utterance.rate = language === 'hi' ? 0.9 : 0.94;
    utterance.pitch = 1;
    utterance.volume = volumeRef.current;
    if (matchingVoice) utterance.voice = matchingVoice;

    utterance.onstart = () => {
      if (requestRef.current !== requestId) return;
      setSpeaking(true);
      setPaused(false);
      setError('');
    };
    utterance.onend = () => {
      if (requestRef.current !== requestId) return;
      setSpeaking(false);
      setPaused(false);
      utteranceRef.current = null;
    };
    utterance.onerror = (event) => {
      if (requestRef.current !== requestId || event.error === 'canceled' || event.error === 'interrupted') return;
      setSpeaking(false);
      setPaused(false);
      setError(language === 'hi'
        ? 'आवाज़ शुरू नहीं हो सकी। कृपया फिर कोशिश करें।'
        : 'Voice playback could not start. Please try again.');
    };

    utteranceRef.current = utterance;
    setError('');
    setSpeaking(true);
    setPaused(false);
    synthesis.speak(utterance);
    return true;
  }, [language, text, voices]);

  const togglePlayback = useCallback(() => {
    const synthesis = getSpeechApi();
    if (!synthesis) {
      speak();
      return;
    }
    if (synthesis.speaking && !synthesis.paused) {
      synthesis.pause();
      setPaused(true);
      setSpeaking(false);
      return;
    }
    if (synthesis.paused) {
      synthesis.resume();
      setPaused(false);
      setSpeaking(true);
      return;
    }
    speak();
  }, [speak]);

  useEffect(() => {
    if (!autoNarrate) {
      getSpeechApi()?.cancel();
      setSpeaking(false);
      setPaused(false);
      return undefined;
    }
    speak(text);
    return () => {
      requestRef.current += 1;
      getSpeechApi()?.cancel();
      utteranceRef.current = null;
      setSpeaking(false);
      setPaused(false);
    };
  }, [autoNarrate, speak, text]);

  useEffect(() => () => getSpeechApi()?.cancel(), []);

  const toggleAutoNarrate = useCallback(() => {
    setError('');
    setAutoNarrate((current) => !current);
  }, []);

  const stopAutoNarrate = useCallback(() => {
    setAutoNarrate(false);
    stop();
  }, [stop]);

  return {
    autoNarrate,
    setAutoNarrate,
    toggleAutoNarrate,
    stopAutoNarrate,
    speaking,
    paused,
    error,
    volume,
    setVolume,
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    voiceName: voices.find((voice) => voice.lang?.toLowerCase().startsWith(language))?.name || '',
    togglePlayback,
    play: speak,
    stop,
  };
}
