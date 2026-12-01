import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, MapPin, Pause, Play, Sparkles, Volume2 } from 'lucide-react';

export function LocationPanel({
  location,
  chapter,
  index,
  total,
  onPrevious,
  onNext,
  expanded,
  onToggle,
  onOpenAll,
  t,
  narration,
  onNarrationToggle,
}) {
  const listenLabel = narration.loading
    ? t('narrationLoading')
    : narration.speaking
      ? t('pauseAudio')
      : narration.paused
        ? t('resumeAudio')
        : t('listen');
  const listenDisabled = !narration.generatedAudio && !narration.speaking && !narration.paused;
  const listenIcon = narration.speaking
    ? <Pause size={14} />
    : narration.paused || narration.loading
      ? <Play size={14} />
      : <Volume2 size={15} />;
  const listenButton = (className) => (
    <button
      type="button"
      className={className}
      onClick={onNarrationToggle}
      aria-label={listenLabel}
      disabled={listenDisabled}
      aria-pressed={narration.speaking || narration.paused}
    >
      {listenIcon}
      <span>{listenLabel}</span>
      {narration.speaking && narration.progress > 0 && (
        <i className="narration-button-progress" style={{ transform: 'scaleX(' + narration.progress + ')' }} />
      )}
    </button>
  );

  return (
    <motion.aside
      className={'location-panel' + (expanded ? ' is-expanded' : '')}
      initial={{ opacity: 0, x: 22 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      aria-label={t('ariaLocationPanel')}
    >
      <div className="panel-mobile-bar">
        <button className="panel-mobile-handle" type="button" onClick={onToggle} aria-label={expanded ? t('close') : t('moreAboutPlace')}>
          <span /><ChevronDown size={15} />
        </button>
        {listenButton('panel-mobile-listen')}
      </div>

      <div className="panel-head">
        <div className="eyebrow-row">
          <span className="eyebrow">{t('journeyMoment')} {String(index + 1).padStart(2, '0')}</span>
          <span className="active-location-badge"><i /> {t('currentPlace')}</span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            <h1 className="location-title">{location.name}</h1>
            <div className="present-day-title">{location.presentDayName}</div>
            <div className="location-region"><MapPin size={13} /> {location.region}</div>
          </motion.div>
        </AnimatePresence>
        <div className="panel-tags">
          <span className="stage-tag">{t('chapter')} {String(location.stage + 1).padStart(2, '0')} · {chapter.title}</span>
          <span className="kanda-tag">{location.kanda}</span>
        </div>
        <div className="panel-header-bottom">
          <div className={'story-voice-note' + (narration.error ? ' is-error' : '')} role="status" aria-live="polite">
            {narration.error || (narration.generatedAudio ? t('recordedNarrationReady') : t('naturalNarrationPending'))}
          </div>
          {listenButton('story-listen-button')}
        </div>
        {narration.source === 'generated' && <small className="narration-credit">{t('narrationCredit')}</small>}
        <div className="location-identification">{location.status}</div>
      </div>

      <div className="panel-scroll" key={location.id}>
        <p className="location-description">{location.desc}</p>

        <details className="narration-transcript">
          <summary>{t('narrationTranscript')}</summary>
          <p>{narration.script}</p>
        </details>

        <div className="content-heading"><Sparkles size={13} /> {t('keyMoments')}</div>
        <ul className="event-list">{location.events.map((event) => <li key={event}>{event}</li>)}</ul>

        <details className="story-context">
          <summary>{t('whyLocation')}</summary>
          <div className="story-context-body">
            <p>{location.confidence}</p>
            {location.sources?.length > 0 && (
              <div className="source-references">
                <div className="content-heading">{t('sources')}</div>
                {location.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                    <span>{source.label}</span>
                    <ExternalLink size={11} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>

      <div className="panel-footer">
        <button className="text-action" type="button" onClick={onOpenAll}>{t('allPlaces')} <span>↗</span></button>
        <div className="panel-navigation">
          <button type="button" className="nav-square" onClick={onPrevious} disabled={index === 0} aria-label={t('previousLocation')}><ChevronLeft size={17} /></button>
          <button type="button" className="nav-square nav-square--next" onClick={onNext} disabled={index === total - 1} aria-label={t('nextLocation')}><ChevronRight size={17} /></button>
        </div>
      </div>
    </motion.aside>
  );
}
