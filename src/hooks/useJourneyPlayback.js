import { useCallback, useEffect, useMemo, useState } from 'react';
import { locations } from '../data/locations.js';

export function useJourneyPlayback({ initialStopDuration = 3600 } = {}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stopDuration, setStopDuration] = useState(initialStopDuration);
  const [navigationRequest, setNavigationRequest] = useState(0);
  const duration = useMemo(() => Math.round(stopDuration / speed), [stopDuration, speed]);

  const navigate = useCallback((nextIndex, { manual = true, fly = true } = {}) => {
    const safeIndex = Math.max(0, Math.min(locations.length - 1, nextIndex));
    if (manual) setIsPlaying(false);
    setActiveIndex(safeIndex);
    if (fly) setNavigationRequest((value) => value + 1);
  }, []);

  const start = useCallback(() => {
    if (activeIndex === locations.length - 1) setActiveIndex(0);
    setIsPlaying(true);
    setNavigationRequest((value) => value + 1);
  }, [activeIndex]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (navigationRequest === 0) {
      start();
      return;
    }
    if (activeIndex === locations.length - 1) {
      setActiveIndex(0);
      setNavigationRequest((value) => value + 1);
    }
    setIsPlaying(true);
  }, [activeIndex, isPlaying, navigationRequest, start]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setTimeout(() => {
      if (activeIndex >= locations.length - 1) {
        setIsPlaying(false);
        return;
      }
      setActiveIndex((index) => index + 1);
      setNavigationRequest((value) => value + 1);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [activeIndex, duration, isPlaying]);


  return {
    activeIndex,
    setActiveIndex,
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    stopDuration,
    setStopDuration,
    duration,
    navigationRequest,
    navigate,
    start,
    toggle,
  };
}