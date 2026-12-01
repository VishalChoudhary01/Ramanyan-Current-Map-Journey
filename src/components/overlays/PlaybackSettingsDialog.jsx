import { AnimatePresence, motion } from 'motion/react';
import { Clock3, Gauge, X } from 'lucide-react';

export function PlaybackSettingsDialog({ open, onClose, speed, onSpeedChange, stopDuration, onDurationChange }) {
  return <AnimatePresence>{open && <motion.div className="dialog-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" initial={{ opacity: 0, y: 18, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.25 }}>
      <header className="dialog-header"><div><span className="eyebrow">THE GUIDED JOURNEY</span><h2 id="settings-title">Journey settings</h2><p>Set the pace of your guided exploration.</p></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close settings"><X size={18} /></button></header>
      <div className="setting-row"><div className="setting-icon"><Gauge size={17} /></div><div className="setting-copy"><strong>Playback speed</strong><small>How quickly the story moves between places</small></div><select value={speed} onChange={(event) => onSpeedChange(Number(event.target.value))} aria-label="Playback speed"><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>
      <div className="setting-row setting-row--duration"><div className="setting-icon"><Clock3 size={17} /></div><div className="setting-copy"><strong>Time at each location</strong><small>{(stopDuration / 1000).toFixed(1)} seconds before continuing</small></div><input type="range" min="2200" max="8000" step="200" value={stopDuration} onChange={(event) => onDurationChange(Number(event.target.value))} aria-label="Time at each location" /></div>
      <button className="dialog-primary" type="button" onClick={onClose}>Done</button>
    </motion.section>
  </motion.div>}</AnimatePresence>;
}