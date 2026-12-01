import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, MapPin, Sparkles } from 'lucide-react';
import { chapters } from '../../data/stages.js';
import { getPresentDayName } from '../../data/locationLabels.js';

export function LocationPanel({ location, index, total, onPrevious, onNext, expanded, onToggle, onOpenAll }) {
  const chapter = chapters[location.stage];

  return (
    <motion.aside
      className={'location-panel' + (expanded ? ' is-expanded' : '')}
      initial={{ opacity: 0, x: 22 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Selected journey location"
    >
      <button className="panel-mobile-handle" type="button" onClick={onToggle} aria-label={expanded ? 'Collapse location details' : 'Expand location details'}>
        <span /><ChevronDown size={15} />
      </button>

      <div className="panel-head">
        <div className="eyebrow-row">
          <span className="eyebrow">Journey moment {String(index + 1).padStart(2, '0')}</span>
          <span className="active-location-badge"><i /> Active location</span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={location.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            <h1 className="location-title">{location.name}</h1>
            <div className="present-day-title">({getPresentDayName(location)})</div>
            <div className="location-region"><MapPin size={13} /> {location.region}</div>
          </motion.div>
        </AnimatePresence>
        <div className="panel-tags">
          <span className="stage-tag">Chapter {String(location.stage + 1).padStart(2, '0')} · {chapter.title}</span>
          <span className="kanda-tag">{location.kanda}</span>
        </div>
        <div className="location-identification">{location.status}</div>
      </div>

      <div className="panel-scroll" key={location.id}>
        <p className="location-description">{location.desc}</p>
        <div className="detail-cards">
          <div className="detail-card"><span>Journey position</span><strong>{String(index + 1).padStart(2, '0')} <i>/ {total}</i></strong></div>
          <div className="detail-card"><span>Ramayana Kanda</span><strong>{location.kanda}</strong></div>
        </div>
        <div className="content-heading"><Sparkles size={13} /> Key moments</div>
        <ul className="event-list">{location.events.map((event) => <li key={event}>{event}</li>)}</ul>
        <div className="content-heading geography-heading">About this location</div>
        <p className="confidence-note">{location.confidence}</p>
        {location.sources?.length > 0 && (
          <div className="source-references">
            <div className="content-heading">Textual and geographical references</div>
            {location.sources.map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                <span>{source.label}</span>
                <ExternalLink size={11} />
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="panel-footer">
        <button className="text-action" type="button" onClick={onOpenAll}>All locations <span>↗</span></button>
        <div className="panel-navigation">
          <button type="button" className="nav-square" onClick={onPrevious} disabled={index === 0} aria-label="Previous location"><ChevronLeft size={17} /></button>
          <button type="button" className="nav-square nav-square--next" onClick={onNext} disabled={index === total - 1} aria-label="Next location"><ChevronRight size={17} /></button>
        </div>
      </div>
    </motion.aside>
  );
}
