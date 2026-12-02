import { isRenderableMapPoint } from './lib/mapLocation.js';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { LngLatBounds } from 'maplibre-gl';
import { Compass, List, Moon, Play, Sun, ZoomIn, ZoomOut, Maximize2, RotateCcw, RotateCw, Mountain, Volume2, VolumeX } from 'lucide-react';
import { locations } from './data/locations.js';
import { chapters } from './data/stages.js';
import { useJourneyPlayback } from './hooks/useJourneyPlayback.js';
import { useTheme } from './hooks/useTheme.js';
import { useLanguage, useLocalizedContent } from './i18n/index.js';
import { useNarration } from './hooks/useNarration.js';
import { useBackgroundMusic } from './hooks/useBackgroundMusic.js';
import { InteractiveMap } from './components/map/InteractiveMap.jsx';
import { LocationPanel } from './components/journey/LocationPanel.jsx';
import { JourneyTimeline } from './components/journey/JourneyTimeline.jsx';
import { AllLocationsDialog } from './components/overlays/AllLocationsDialog.jsx';
import { PlaybackSettingsDialog } from './components/overlays/PlaybackSettingsDialog.jsx';
import { IntroLoader } from './components/overlays/IntroLoader.jsx';

export function App() {
  const reducedMotion = useReducedMotion();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const content = useLocalizedContent(locations, chapters, language);
  const displayLocations = content.locations;
  const displayChapters = content.chapters;
  const [map, setMap] = useState(null);
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [autoNarrate, setAutoNarrate] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);

  const playback = useJourneyPlayback({
    initialStopDuration: 3600,
    holdPlayback: autoNarrate,
  });
  const activeLocation = displayLocations[playback.activeIndex];

  const handleNarrationComplete = useCallback(() => {
    if (!autoNarrate) return;
    if (playback.activeIndex >= displayLocations.length - 1) {
      playback.setIsPlaying(false);
      return;
    }
    playback.navigate(playback.activeIndex + 1, { manual: false, fly: true });
  }, [autoNarrate, displayLocations.length, playback.activeIndex, playback.navigate, playback.setIsPlaying]);

  const handleNarrationError = useCallback(() => {
    playback.setIsPlaying(false);
  }, [playback.setIsPlaying]);

  const narration = useNarration({
    location: activeLocation,
    language,
    onComplete: handleNarrationComplete,
    onError: handleNarrationError,
    t,
  });
  const backgroundMusic = useBackgroundMusic({ narrationActive: narration.speaking || narration.loading });
  const ambientMusicActive = backgroundMusic.enabled && backgroundMusic.playing;

  const handleAmbientMusicToggle = useCallback(() => {
    if (backgroundMusic.playing) {
      backgroundMusic.setEnabled(false);
      return;
    }
    if (!backgroundMusic.enabled) {
      backgroundMusic.setEnabled(true);
      return;
    }
    backgroundMusic.retry({ userGesture: true });
  }, [backgroundMusic.enabled, backgroundMusic.playing, backgroundMusic.retry, backgroundMusic.setEnabled]);

  // Automatic mode is scene-driven: one recording must finish before the
  // active location changes. No timer can advance a voiced scene.
  useEffect(() => {
    if (!autoNarrate || !playback.isPlaying || !activeLocation) return;
    const expectedKey = String(activeLocation.id) + ':' + language;
    if (narration.mode === 'auto' && narration.sceneKey === expectedKey) return;
    narration.play('auto');
  }, [
    activeLocation?.id,
    autoNarrate,
    language,
    narration.mode,
    narration.paused,
    narration.play,
    narration.resume,
    narration.sceneKey,
    playback.isPlaying,
  ]);

  // Audio progress drives both the journey dock and the existing route animation.
  useEffect(() => {
    if (!autoNarrate || narration.mode !== 'auto') return;
    playback.progressRef.current = narration.progress;
    playback.setProgress(narration.progress);
  }, [autoNarrate, narration.mode, narration.progress, playback.progressRef, playback.setProgress]);

  // A journey pause pauses the same audio element and preserves its timestamp.
  useEffect(() => {
    if (!autoNarrate || narration.mode !== 'auto') return;
    if (!playback.isPlaying && narration.speaking) narration.pause();
    if (playback.isPlaying && narration.paused) narration.resume();
  }, [autoNarrate, narration.mode, narration.pause, narration.paused, narration.resume, narration.speaking, playback.isPlaying]);

  const handleSelect = useCallback((index, options = {}) => {
    narration.stop();
    playback.navigate(index, options);
    if (window.innerWidth <= 760) setPanelExpanded(true);
  }, [narration.stop, playback.navigate]);

  const handleLanguageChange = useCallback((nextLanguage) => {
    narration.stop();
    setLanguage(nextLanguage);
  }, [narration.stop, setLanguage]);

  const setAutomaticNarration = useCallback((enabled) => {
    const nextEnabled = Boolean(enabled);
    if (!nextEnabled || narration.mode === 'manual') narration.stop();
    if (!nextEnabled) {
      playback.progressRef.current = 0;
      playback.setProgress(0);
    }
    setAutoNarrate(nextEnabled);
  }, [narration.stop, playback.progressRef, playback.setProgress]);

  const handleNarrationToggle = useCallback(() => {
    if (autoNarrate && narration.mode === 'auto') {
      if (narration.speaking || narration.loading) {
        narration.pause();
        playback.setIsPlaying(false);
      } else if (narration.paused) {
        playback.setIsPlaying(true);
      } else {
        narration.play('auto');
        playback.setIsPlaying(true);
      }
      return;
    }
    if (playback.isPlaying) playback.setIsPlaying(false);
    narration.togglePlayback();
  }, [autoNarrate, narration.loading, narration.mode, narration.pause, narration.paused, narration.play, narration.speaking, narration.togglePlayback, playback.isPlaying, playback.setIsPlaying]);

  const toggleJourney = useCallback(() => {
    if (playback.isPlaying) {
      if (autoNarrate && narration.mode === 'auto') narration.pause();
      playback.setIsPlaying(false);
      return;
    }
    if (narration.mode === 'manual') narration.stop();
    if (playback.activeIndex >= displayLocations.length - 1) {
      if (autoNarrate) {
        playback.navigate(0, { manual: false, fly: true });
        playback.setIsPlaying(true);
      } else {
        playback.start();
      }
      return;
    }
    if (autoNarrate && narration.mode === 'auto' && narration.error) narration.play('auto');
    playback.setIsPlaying(true);
  }, [autoNarrate, displayLocations.length, narration.error, narration.mode, narration.pause, narration.play, narration.stop, playback.activeIndex, playback.navigate, playback.setIsPlaying, playback.start, playback.isPlaying]);

  const handleMapReady = useCallback((instance) => {
    setMap(instance);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroComplete(true);
  }, []);

  const handleFit = useCallback(() => {
    if (!map) return;
    const coordinates = locations
      .filter(isRenderableMapPoint)
      .map((location) => [location.lon, location.lat]);
    if (!coordinates.length) return;
    const bounds = coordinates.reduce((current, point) => current.extend(point), new LngLatBounds(coordinates[0], coordinates[0]));
    map.fitBounds(bounds, {
      padding: { top: 96, right: window.innerWidth > 1180 ? 430 : 70, bottom: 190, left: 64 },
      duration: reducedMotion ? 0 : 1450,
      maxZoom: 5.2,
    });
  }, [map, reducedMotion]);

  const zoom = (direction) => map?.easeTo({ zoom: Math.max(3, Math.min(18, map.getZoom() + direction)), duration: reducedMotion ? 0 : 280 });
  const rotate = (direction) => map?.easeTo({ bearing: map.getBearing() + direction, duration: reducedMotion ? 0 : 420 });
  const togglePitch = () => map?.easeTo({ pitch: map.getPitch() > 20 ? 0 : 48, duration: reducedMotion ? 0 : 620 });

  const resetView = () => {
    narration.stop();
    setAutoNarrate(false);
    playback.setIsPlaying(false);
    playback.navigate(0, { manual: true, fly: false });
    if (map) map.easeTo({ center: [79.5, 19.3], zoom: 4.45, pitch: 32, bearing: -7, duration: reducedMotion ? 0 : 900 });
    setPanelExpanded(false);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      if (!introComplete) return;
      if (target instanceof HTMLElement && (
        ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName)
        || target.isContentEditable
      )) return;
      if (event.code === 'Escape') { setLocationsOpen(false); setSettingsOpen(false); }
      if (event.code === 'Space' && !locationsOpen && !settingsOpen) { event.preventDefault(); toggleJourney(); }
      if (event.code === 'ArrowLeft' && !locationsOpen && !settingsOpen) { event.preventDefault(); handleSelect(playback.activeIndex - 1); }
      if (event.code === 'ArrowRight' && !locationsOpen && !settingsOpen) { event.preventDefault(); handleSelect(playback.activeIndex + 1); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelect, introComplete, locationsOpen, playback.activeIndex, settingsOpen, toggleJourney]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {!introComplete ? (
          <IntroLoader
            key="ramayana-intro"
            reducedMotion={Boolean(reducedMotion)}
            tagline={t('brandTagline')}
            subtitle={t('introTitle')}
            onComplete={handleIntroComplete}
          />
        ) : (
          <motion.div
            key="ramayana-app"
            className="atlas-app"
            data-theme={theme}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.56, ease: 'easeOut' }}
          >
        <header className="topbar">
          <a className="brand-lockup" href="#top" aria-label="Ramayana home" onClick={(event) => event.preventDefault()}>
            <span className="brand-emblem"><img src="/ramayana-om.svg" alt="" /></span>
            <span className="brand-copy"><strong>Ramayana</strong><small>{t('brandTagline')}</small></span>
          </a>
          <div className="topbar-actions">
            <div className="language-switcher" role="group" aria-label={t('language')}>
              <button type="button" aria-pressed={language === 'en'} onClick={() => handleLanguageChange('en')}>EN</button>
              <button type="button" aria-pressed={language === 'hi'} onClick={() => handleLanguageChange('hi')}>हिन्दी</button>
            </div>
            <button type="button" className="header-action header-action--quiet" onClick={() => setLocationsOpen(true)} aria-label={t('allPlaces')}>
              <List size={15} /><span>{t('places')}</span>
            </button>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? t('switchToDark') : t('switchToLight')}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button type="button" className="header-action header-action--primary" onClick={toggleJourney}>
              <span className="button-play">{playback.isPlaying ? 'Ⅱ' : <Play size={13} fill="currentColor" />}</span>
              <span>{playback.isPlaying ? t('pauseJourney') : playback.navigationRequest > 0 ? t('resumeJourney') : t('startJourney')}</span>
            </button>
          </div>
          <button
            type="button"
            className="mobile-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t('switchToDark') : t('switchToLight')}
            title={theme === 'light' ? t('switchToDark') : t('switchToLight')}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </header>

        <main className="atlas-main">
          <InteractiveMap
            locations={displayLocations}
            activeIndex={playback.activeIndex}
            theme={theme}
            onSelect={handleSelect}
            onMapReady={handleMapReady}
            navigationRequest={playback.navigationRequest}
            reducedMotion={Boolean(reducedMotion)}
            progress={playback.progress}
            progressRef={playback.progressRef}
            isPlaying={playback.isPlaying}
            t={t}
          />

          <div className="map-intro-card">
            <span className="intro-ornament">✳</span>
            <div>
              <span className="eyebrow">{t('introEyebrow')}</span>
              <strong>{t('introTitle')}</strong>
              <small>{t('introDescription')}</small>
            </div>
          </div>

          <div className="map-tools" aria-label={t('mapControls')}>
            <button type="button" onClick={() => zoom(1)} title={t('zoomIn')} aria-label={t('zoomIn')}><ZoomIn size={17} /></button>
            <button type="button" onClick={() => zoom(-1)} title={t('zoomOut')} aria-label={t('zoomOut')}><ZoomOut size={17} /></button>
            <span className="tool-separator" />
            <button type="button" onClick={handleFit} title={t('showWholeJourney')} aria-label={t('showWholeJourney')}><Maximize2 size={16} /></button>
            <button type="button" onClick={() => rotate(-30)} title={t('rotateLeft')} aria-label={t('rotateLeft')}><RotateCcw size={16} /></button>
            <button type="button" onClick={() => rotate(30)} title={t('rotateRight')} aria-label={t('rotateRight')}><RotateCw size={16} /></button>
            <button type="button" onClick={togglePitch} title={t('changeMapTilt')} aria-label={t('changeMapTilt')}><Mountain size={16} /></button>
            <button type="button" onClick={resetView} title={t('resetMap')} aria-label={t('resetMap')}><Compass size={17} /></button>
            <span className="tool-separator" />
            <button type="button" className={ambientMusicActive ? 'ambient-toggle is-on' : 'ambient-toggle'} onClick={handleAmbientMusicToggle} title={ambientMusicActive ? t('ambientMusicOff') : t('ambientMusicOn')} aria-label={ambientMusicActive ? t('ambientMusicOff') : t('ambientMusicOn')} aria-pressed={ambientMusicActive}>
              {ambientMusicActive ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>

          <button
            type="button"
            className={ambientMusicActive ? 'ambient-toggle ambient-toggle--mobile is-on' : 'ambient-toggle ambient-toggle--mobile'}
            onClick={handleAmbientMusicToggle}
            title={ambientMusicActive ? t('ambientMusicOff') : t('ambientMusicOn')}
            aria-label={ambientMusicActive ? t('ambientMusicOff') : t('ambientMusicOn')}
            aria-pressed={ambientMusicActive}
          >
            {ambientMusicActive ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span>{ambientMusicActive ? t('ambientMusic') : backgroundMusic.status === 'blocked' ? t('tapForMusic') : t('ambientMusicOn')}</span>
          </button>

          <div className="map-legend">
            <span className="legend-label">{t('journeyPaths')}</span>
            <span><i className="legend-point" /> {t('sacredPlaces')}</span>
            <span><i className="legend-solid" /> {t('mainJourney')}</span>
            <span><i className="legend-dashed" /> {t('hanumanJourney')}</span>
            <span><i className="legend-return" /> {t('returnJourney')}</span>
            <span><i className="legend-sita" /> {t('sitaJourney')}</span>
            <span><i className="legend-legacy" /> {t('sonsJourney')}</span>
          </div>

          <LocationPanel
            location={activeLocation}
            chapter={displayChapters[activeLocation.stage]}
            index={playback.activeIndex}
            total={displayLocations.length}
            expanded={panelExpanded}
            onPrevious={() => handleSelect(playback.activeIndex - 1)}
            onNext={() => handleSelect(playback.activeIndex + 1)}
            onToggle={() => setPanelExpanded((value) => !value)}
            onOpenAll={() => setLocationsOpen(true)}
            t={t}
            narration={narration}
            onNarrationToggle={handleNarrationToggle}
          />

          <JourneyTimeline
            chapters={displayChapters}
            activeIndex={playback.activeIndex}
            onSelectChapter={(index) => handleSelect(index)}
            isPlaying={playback.isPlaying}
            progress={autoNarrate && narration.mode === 'auto' ? narration.progress : playback.progress}
            onTogglePlayback={toggleJourney}
            speed={playback.speed}
            onSpeedChange={playback.setSpeed}
            onOpenSettings={() => setSettingsOpen(true)}
            totalLocations={displayLocations.length}
            onOpenLocations={() => setLocationsOpen(true)}
            t={t}
          />

          <div className="bottom-note"><span>{t('brandTagline')}</span><span>{t('tagline')}</span></div>
        </main>

        <AnimatePresence>
          {playback.activeIndex === displayLocations.length - 1 && !playback.isPlaying && playback.navigationRequest > 0 && (
            <motion.div className="completion-toast" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
              <span>✦</span>
              <div><strong>{t('completionTitle')}</strong><small>{t('completionDescription')}</small></div>
              <button type="button" onClick={toggleJourney}>{t('replay')}</button>
            </motion.div>
          )}
        </AnimatePresence>

        <AllLocationsDialog
          open={locationsOpen}
          locations={displayLocations}
          chapters={displayChapters}
          activeIndex={playback.activeIndex}
          onClose={() => setLocationsOpen(false)}
          onSelect={(index) => handleSelect(index)}
          t={t}
        />
        <PlaybackSettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          stopDuration={playback.stopDuration}
          onDurationChange={playback.setStopDuration}
          t={t}
          volume={narration.volume}
          onVolumeChange={narration.setVolume}
          autoNarrate={autoNarrate}
          onAutoNarrateChange={setAutomaticNarration}
          language={language}
          onLanguageChange={handleLanguageChange}
          theme={theme}
          onToggleTheme={toggleTheme}
          ambientEnabled={backgroundMusic.enabled}
          ambientVolume={backgroundMusic.volume}
          ambientPlaying={backgroundMusic.playing}
          ambientStatus={backgroundMusic.status}
          onAmbientToggle={backgroundMusic.setEnabled}
          onAmbientVolumeChange={backgroundMusic.setVolume}
        />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
