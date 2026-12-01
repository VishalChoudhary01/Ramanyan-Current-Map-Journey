import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { chapters } from '../../data/stages.js';

export function JourneyTimeline({
  activeIndex,
  onSelectChapter,
  isPlaying,
  duration,
  progress,
  onTogglePlayback,
  speed,
  onOpenSettings,
  totalLocations,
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
    <div className="journey-dock">
      <div className="dock-topline">
        <div className="dock-title-wrap">
          <span className="dock-kicker">THE SACRED JOURNEY</span>
          <strong>Follow the story, one chapter at a time</strong>
        </div>
        <div className="dock-meta">
          <span>{String(activeIndex + 1).padStart(2, '0')} <i>/ {totalLocations} locations</i></span>
          <span className="dock-divider" />
          {activeChapter.shortTitle}
        </div>
      </div>

      <div className="stage-track" style={{ "--chapter-count": chapters.length }} role="group" aria-label="Journey chapters">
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
            >
              <span className="stage-node"><span /></span>
              <span className="stage-name">{chapter.shortTitle}</span>
              <span className="stage-count">{chapter.end - chapter.start + 1} locations</span>
            </button>
          );
        })}
      </div>

      <div className="dock-controls">
        <button
          className="dock-play"
          type="button"
          onClick={onTogglePlayback}
          aria-label={isPlaying ? 'Pause guided journey' : 'Play guided journey'}
        >
          <span className="play-symbol">{isPlaying ? 'Ⅱ' : '▶'}</span>
          {isPlaying ? 'Pause journey' : 'Play journey'}
        </button>
        <div className="playback-track" aria-label="Journey progress">
          <span style={{ transform: 'scaleX(' + (isPlaying || progress > 0 ? progress : 0) + ')' }} />
        </div>
        <button className="speed-button" type="button" onClick={onOpenSettings} title="Journey settings">
          {speed.toFixed(speed % 1 ? 2 : 0)}× <span>·</span> Settings
        </button>
      </div>
    </div>
  );
}
