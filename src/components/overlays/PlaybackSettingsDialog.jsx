import { AnimatePresence, motion } from 'motion/react';
import { Clock3, Gauge, Languages, Moon, Sun, Volume2, VolumeX, X } from 'lucide-react';

export function PlaybackSettingsDialog({
  open,
  onClose,
  speed,
  onSpeedChange,
  stopDuration,
  onDurationChange,
  t,
  volume = 0.9,
  onVolumeChange,
  autoNarrate = false,
  onAutoNarrateChange,
  language = 'en',
  onLanguageChange,
  theme = 'dark',
  onToggleTheme,
  ambientEnabled = true,
  ambientVolume = 0.1,
  ambientPlaying = false,
  ambientStatus = 'loading',
  onAmbientToggle,
  onAmbientVolumeChange,
}) {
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
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25 }}
          >
            <header className="dialog-header">
              <div>
                <span className="eyebrow">{t('timelineEyebrow')}</span>
                <h2 id="settings-title">{t('journeySettings')}</h2>
                <p>{t('journeySettingsHint')}</p>
              </div>
              <button type="button" className="icon-button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
            </header>

            <div className="setting-row setting-row--preferences">
              <div className="setting-icon"><Languages size={17} /></div>
              <div className="setting-copy">
                <strong>{t('language')}</strong>
                <small>{language === 'en' ? 'English' : 'हिन्दी'}</small>
              </div>
              <div className="setting-language-switch" role="group" aria-label={t('language')}>
                <button type="button" aria-pressed={language === 'en'} onClick={() => onLanguageChange?.('en')}>EN</button>
                <button type="button" aria-pressed={language === 'hi'} onClick={() => onLanguageChange?.('hi')}>हिन्दी</button>
              </div>
            </div>

            <div className="setting-row setting-row--appearance">
              <div className="setting-icon">{theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />}</div>
              <div className="setting-copy">
                <strong>{t('appearance')}</strong>
                <small>{theme === 'dark' ? t('switchToLight') : t('switchToDark')}</small>
              </div>
              <button className="setting-theme-button" type="button" onClick={onToggleTheme}>
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                <span>{theme === 'dark' ? t('switchToLight') : t('switchToDark')}</span>
              </button>
            </div>

            <div className="setting-row">
              <div className="setting-icon"><Gauge size={17} /></div>
              <div className="setting-copy">
                <strong>{t('playbackSpeed')}</strong>
                <small>{t('playbackSpeedHint')}</small>
              </div>
              <select value={speed} onChange={(event) => onSpeedChange(Number(event.target.value))} aria-label={t('playbackSpeed')}>
                <option value="0.5">0.5×</option>
                <option value="0.75">0.75×</option>
                <option value="1">1×</option>
                <option value="1.25">1.25×</option>
                <option value="1.5">1.5×</option>
                <option value="2">2×</option>
              </select>
            </div>

            <div className="setting-row setting-row--duration">
              <div className="setting-icon"><Clock3 size={17} /></div>
              <div className="setting-copy">
                <strong>{t('timeAtPlace')}</strong>
                <small>{(stopDuration / 1000).toFixed(1)} {t('seconds')}</small>
              </div>
              <input
                type="range"
                min="2200"
                max="8000"
                step="200"
                value={stopDuration}
                onChange={(event) => onDurationChange(Number(event.target.value))}
                aria-label={t('timeAtPlace')}
              />
            </div>

            <div className="setting-row setting-row--narration">
              <div className="setting-icon"><Volume2 size={17} /></div>
              <div className="setting-copy">
                <strong>{t('narrationSetting')}</strong>
                <small>{t('narrationSettingHint')}</small>
              </div>
              <label className="setting-switch">
                <input
                  type="checkbox"
                  checked={autoNarrate}
                  onChange={(event) => onAutoNarrateChange?.(event.target.checked)}
                  aria-label={t('narrationSetting')}
                />
                <span>{autoNarrate ? t('enabled') : t('disabled')}</span>
              </label>
            </div>

            <div className="setting-row setting-row--ambient">
              <div className="setting-icon">{ambientEnabled && ambientPlaying ? <Volume2 size={17} /> : <VolumeX size={17} />}</div>
              <div className="setting-copy">
                <strong>{t('ambientMusic')}</strong>
                <small>{ambientEnabled
                  ? ambientPlaying
                    ? t('ambientMusicHint')
                    : ambientStatus === 'unavailable'
                      ? t('ambientMusicUnavailable')
                      : t('ambientMusicWaiting')
                  : t('disabled')}</small>
              </div>
              <label className="setting-switch">
                <input type="checkbox" checked={ambientEnabled} onChange={(event) => onAmbientToggle?.(event.target.checked)} aria-label={t('ambientMusic')} />
                <span>{ambientEnabled ? t('enabled') : t('disabled')}</span>
              </label>
            </div>

            <div className="setting-row setting-row--ambient-volume">
              <div className="setting-icon"><Volume2 size={17} /></div>
              <div className="setting-copy">
                <strong>{t('ambientVolume')}</strong>
                <small>{Math.round(ambientVolume * 100)}%</small>
              </div>
              <input type="range" min="0" max="0.25" step="0.01" value={ambientVolume} onChange={(event) => onAmbientVolumeChange?.(Number(event.target.value))} aria-label={t('ambientVolume')} />
            </div>

            <div className="setting-row setting-row--volume">
              <div className="setting-icon"><Volume2 size={17} /></div>
              <div className="setting-copy">
                <strong>{t('voiceVolume')}</strong>
                <small>{Math.round(volume * 100)}%</small>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(event) => onVolumeChange?.(Number(event.target.value))}
                aria-label={t('voiceVolume')}
              />
            </div>

            <button className="dialog-primary" type="button" onClick={onClose}>{t('done')}</button>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
