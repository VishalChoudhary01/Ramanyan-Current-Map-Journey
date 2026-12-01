import { motion } from 'motion/react';
import { stages } from '../../data/stages.js';

export function JourneyTimeline({ activeIndex, onSelectStage, isPlaying, duration, onTogglePlayback, speed, onSpeedChange, onOpenSettings }) {
  const activeStage = stages.find((stage) => activeIndex >= stage.start && activeIndex <= stage.end) || stages[0];
  return (
    <div className="journey-dock">
      <div className="dock-topline">
        <div className="dock-title-wrap"><span className="dock-kicker">THE SACRED ROUTE</span><strong>Follow the journey, one chapter at a time</strong></div>
        <div className="dock-meta"><span>{String(activeIndex + 1).padStart(2, '0')} <i>/ 30 locations</i></span><span className="dock-divider" />{activeStage.shortTitle}</div>
      </div>
      <div className="stage-track" role="group" aria-label="Journey stages">
        <div className="track-rail"><motion.div className="track-progress" animate={{ width: `${(activeIndex / 29) * 100}%` }} transition={{ duration: 0.6 }} /></div>
        {stages.map((stage) => {
          const active = stage.id === activeStage.id;
          const complete = activeIndex > stage.end;
          return (
            <button type="button" key={stage.id} className={`stage-stop${active ? ' is-active' : ''}${complete ? ' is-complete' : ''}`} onClick={() => onSelectStage(stage.start)} aria-current={active ? 'step' : undefined}>
              <span className="stage-node"><span /></span>
              <span className="stage-name">{stage.shortTitle}</span>
              <span className="stage-count">{stage.end - stage.start + 1} locations</span>
            </button>
          );
        })}
      </div>
      <div className="dock-controls">
        <button className="dock-play" type="button" onClick={onTogglePlayback} aria-label={isPlaying ? 'Pause guided journey' : 'Play guided journey'}>
          <span className="play-symbol">{isPlaying ? 'Ⅱ' : '▶'}</span>{isPlaying ? 'Pause journey' : 'Play journey'}
        </button>
        <div key={activeIndex} className={`playback-track${isPlaying ? ' is-playing' : ''}`} style={{ '--stop-duration': `${duration}ms` }} aria-label="Autoplay location progress"><span /></div>
        <button className="speed-button" type="button" onClick={onOpenSettings} title="Playback settings">{speed.toFixed(speed % 1 ? 2 : 0)}× <span>·</span> Settings</button>
      </div>
    </div>
  );
}