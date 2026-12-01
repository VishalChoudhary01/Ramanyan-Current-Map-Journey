import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapPin, Search, X } from 'lucide-react';

export function AllLocationsDialog({ open, locations, chapters, activeIndex, onClose, onSelect, t }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => locations
    .map((location, index) => ({ ...location, index }))
    .filter((location) => (
      (location.searchText || [
        location.name,
        location.region,
        location.stageName,
        location.kanda,
        location.presentDayName,
      ].join(' ')).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim())
    )), [locations, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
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
                <span className="eyebrow">{t('introEyebrow')}</span>
                <h2 id="locations-dialog-title">{t('allJourneyPlaces')}</h2>
                <p>{t('placesDescription')}</p>
              </div>
              <button type="button" className="icon-button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
            </header>

            <label className="dialog-search">
              <Search size={16} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('searchPlaces')}
                autoFocus
                aria-label={t('searchPlaces')}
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
                    <small>{location.presentDayName}</small>
                  </span>
                  <span className="list-stage">{chapters[location.stage]?.shortTitle}</span>
                  <MapPin size={15} />
                </button>
              ))}
              {!filtered.length && <div className="empty-search">{t('noPlacesFound')}</div>}
            </div>

            <footer className="dialog-footer">
              <span>{filtered.length} / {locations.length} {t('places').toLowerCase()}</span>
              <span>{t('mapLocationNote')}</span>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
