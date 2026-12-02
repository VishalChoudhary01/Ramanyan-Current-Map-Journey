const cleanLabel = (value) => {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || /^(?:undefined|null|nan)$/i.test(text)) return '';
  return text;
};

export function isRenderableMapPoint(location) {
  if (!location || location.mapDisplay?.type !== 'point') return false;
  if (typeof location.lat !== 'number' || typeof location.lon !== 'number') return false;
  if (!Number.isFinite(location.lat) || !Number.isFinite(location.lon)) return false;
  if (location.lat < -90 || location.lat > 90 || location.lon < -180 || location.lon > 180) return false;
  const place = cleanLabel(location.presentDayName) || cleanLabel(location.region);
  return Boolean(cleanLabel(location.name) && place);
}

export function getMapLabel(location) {
  if (!isRenderableMapPoint(location)) return null;
  const name = cleanLabel(location.name);
  const place = cleanLabel(location.presentDayName) || cleanLabel(location.region);
  if (!name || !place) return null;
  return {name, place};
}
