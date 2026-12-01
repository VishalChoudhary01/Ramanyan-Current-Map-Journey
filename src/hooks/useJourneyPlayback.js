import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { locations } from '../data/locations.js';

export function useJourneyPlayback({ initialStopDuration = 4200, holdPlayback = false } = {}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [stopDuration, setStopDuration] = useState(initialStopDuration);
  const [navigationRequest, setNavigationRequest] = useState(0);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const duration = useMemo(() => {
    const safeSpeed = Math.max(0.25, Number(speed) || 1);
    return Math.max(500, Math.round(stopDuration / safeSpeed));
  }, [stopDuration, speed]);

  const commitProgress = useCallback((value) => {
    const safeValue = Math.max(0, Math.min(1, value));
    progressRef.current = safeValue;
    setProgress(safeValue);
  }, []);

  const navigate = useCallback((nextIndex, { manual = true, fly = true } = {}) => {
    const safeIndex = Math.max(0, Math.min(locations.length - 1, nextIndex));
    if (manual) setIsPlaying(false);
    commitProgress(0);
    setActiveIndex(safeIndex);
    if (fly) setNavigationRequest((value) => value + 1);
  }, [commitProgress]);

  const start = useCallback(() => {
    setIsPlaying(false);
    commitProgress(0);
    setActiveIndex(0);
    setNavigationRequest((value) => value + 1);
    window.requestAnimationFrame(() => setIsPlaying(true));
  }, [commitProgress]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      commitProgress(progressRef.current);
      setIsPlaying(false);
      return;
    }

    if (activeIndex >= locations.length - 1) {
      start();
      return;
    }

    if (navigationRequest === 0) {
      setNavigationRequest((value) => value + 1);
    }

    // progressRef is not reset here: resume continues at the exact same point.
    setIsPlaying(true);
  }, [activeIndex, commitProgress, isPlaying, navigationRequest, start]);

  useEffect(() => {
    if (!isPlaying || holdPlayback) return undefined;

    if (activeIndex >= locations.length - 1) {
      setIsPlaying(false);
      commitProgress(0);
      return undefined;
    }

    let frameId = 0;
    let startedAt = null;
    let lastUiUpdate = 0;
    const startingProgress = progressRef.current;

    const tick = (now) => {
      if (startedAt === null) startedAt = now;

      const nextProgress = Math.min(1, startingProgress + (now - startedAt) / duration);
      progressRef.current = nextProgress;

      // Keep the Three.js animation on a ref at display refresh rate, while
      // React's UI progress updates at a lighter 20 fps.
      if (now - lastUiUpdate >= 50 || nextProgress >= 1) {
        setProgress(nextProgress);
        lastUiUpdate = now;
      }

      if (nextProgress >= 1) {
        progressRef.current = 0;
        setProgress(0);
        setActiveIndex((current) => Math.min(locations.length - 1, current + 1));
        setNavigationRequest((value) => value + 1);
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [activeIndex, commitProgress, duration, holdPlayback, isPlaying]);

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
    progress,
    setProgress,
    progressRef,
    navigationRequest,
    navigate,
    start,
    toggle,
  };
}
