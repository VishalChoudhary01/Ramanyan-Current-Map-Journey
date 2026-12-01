import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapPin, Search, X } from 'lucide-react';
import { chapters } from '../../data/stages.js';

export function AllLocationsDialog({ open, locations, activeIndex, onClose, onSelect }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => locations
    .map((location, index) => ({ ...location, index }))
    .filter((location) => (
      (location.name + ' ' + location.region + ' ' + location.stageName + ' ' + location.kanda)
        .toLowerCase()
        .includes(query.toLowerCase().trim())
    )), [locations, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            className="locations-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="locations-dialog-title"
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.28 }}
          >
            <header className="dialog-header">
              <div>
                <span className="eyebrow">EXPLORE THE ATLAS</span>
                <h2 id="locations-dialog-title">All sacred locations</h2>
                <p>Thirty moments across eight chapters of the journey.</p>
              </div>
              <button type="button" className="icon-button" onClick={onClose} aria-label="Close locations"><X size={18} /></button>
            </header>

            <label className="dialog-search">
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search a location, region or Kanda…"
                autoFocus
              />
            </label>

            <div className="location-list">
              {filtered.map((location) => (
                <button
                  type="button"
                  className={'location-list-item' + (location.index === activeIndex ? ' selected' : '')}
                  key={location.id}
                  onClick={() => {
                    onSelect(location.index);
                    onClose();
                  }}
                >
                  <span className="list-index">{String(location.index + 1).padStart(2, '0')}</span>
                  <span className="list-copy">
                    <strong>{location.name}</strong>
                    <small>{location.region}</small>
                  </span>
                  <span className="list-stage">{chapters[location.stage].shortTitle}</span>
                  <MapPin size={15} />
                </button>
              ))}
              {!filtered.length && <div className="empty-search">No locations match this search.</div>}
            </div>

            <footer className="dialog-footer">
              <span>{filtered.length} of {locations.length} locations</span>
              <span>Traditional and approximate identifications are labelled.</span>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
