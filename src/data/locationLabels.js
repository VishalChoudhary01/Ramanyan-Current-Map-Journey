// Present-day references are stored with each location record.
// They describe traditional, approximate or debated associations and do not
// claim every Ramayana-era event has a verified modern coordinate.
export function getPresentDayName(locationOrId) {
  if (typeof locationOrId === 'object' && locationOrId !== null) {
    return locationOrId.presentDayName || locationOrId.region || 'Present-day identification varies';
  }
  return 'Present-day identification varies';
}

export function formatLocationLabel(location) {
  return location.name + ' (' + getPresentDayName(location) + ')';
}
