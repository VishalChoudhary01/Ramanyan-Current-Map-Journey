import { useEffect, useRef } from 'react';
import { List } from 'lucide-react';
import { motion } from 'motion/react';

export function JourneyTimeline({
  chapters,
  activeIndex,
  onSelectChapter,
  isPlaying,
  progress,
  onTogglePlayback,
  speed,
  onOpenSettings,
  onOpenLocations,
  totalLocations,
  t,
  entrance,
}) {
  const activeChapter = chapters.find((chapter) => (
    activeIndex >= chapter.start && activeIndex <= chapter.end
  )) || chapters[0];
  const activeStopRef = useRef(null);

  useEffect(() => {
    activeStopRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [activeChapter.id]);

  return (
    <motion.div className="journey-dock" aria-label={t('timelineTitle')} {...entrance}>
      <div className="dock-topline">
        <div className="dock-title-wrap">
          <span className="dock-kicker">{t('timelineEyebrow')}</span>
          <strong>{t('timelineTitle')}</strong>
        </div>
        <div className="dock-meta">
          <span>{String(activeIndex + 1).padStart(2, '0')} <i>/ {totalLocations} {t('places').toLowerCase()}</i></span>
          <span className="dock-divider" />
          {activeChapter.shortTitle}
        </div>
      </div>

      <div className="stage-track" style={{ "--chapter-count": chapters.length }} role="group" aria-label={t('timelineTitle')}>
        <div className="track-rail">
          <motion.div
            className="track-progress"
            animate={{ width: (activeIndex / Math.max(1, totalLocations - 1)) * 100 + '%' }}
            transition={{ duration: 0.6 }}
          />
        </div>

        {chapters.map((chapter) => {
          const active = chapter.id === activeChapter.id;
          const complete = activeIndex > chapter.end;
          return (
            <button
              type="button"
              key={chapter.id}
              ref={active ? activeStopRef : undefined}
              className={'stage-stop' + (active ? ' is-active' : '') + (complete ? ' is-complete' : '')}
              onClick={() => onSelectChapter(chapter.start)}
              aria-current={active ? 'step' : undefined}
              title={chapter.title}
              aria-label={chapter.title}
            >
              <span className="stage-node"><span /></span>
              <span className="stage-name">{chapter.shortTitle}</span>
              <span className="stage-count">{chapter.end - chapter.start + 1} {t('places').toLowerCase()}</span>
            </button>
          );
        })}
      </div>

      <div className="dock-controls">
        <button
          className="dock-play"
          type="button"
          onClick={onTogglePlayback}
          aria-label={isPlaying ? t('pauseJourney') : t('playJourney')}
        >
          <span className="play-symbol">{isPlaying ? 'Ⅱ' : '▶'}</span>
          {isPlaying ? t('pauseJourneyShort') : t('playJourney')}
        </button>
        <button className="dock-places" type="button" onClick={onOpenLocations}>
          <List size={13} />
          <span>{t('allPlaces')}</span>
        </button>
        <div className="playback-track" aria-label={t('journeyProgress')}>
          <span style={{ transform: 'scaleX(' + (isPlaying || progress > 0 ? progress : 0) + ')' }} />
        </div>
        <button className="speed-button" type="button" onClick={onOpenSettings} title={t('settings')}>
          {speed.toFixed(speed % 1 ? 2 : 0)}× <span>·</span> {t('settings')}
        </button>
      </div>
      <div className="dock-attribution" aria-label="Map data credits">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
          © OpenMapTiles
        </a>
      </div>
    </motion.div>
  );
}
