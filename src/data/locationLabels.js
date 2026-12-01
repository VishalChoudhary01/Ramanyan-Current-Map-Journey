// Present-day map references for each Ramayana story location.
// Regional wording is intentional: these are traditional, approximate or debated associations.
export const presentDayNames = {
  0: 'Ayodhya, Uttar Pradesh',
  1: 'Janakpur, Nepal',
  2: 'Ayodhya, Uttar Pradesh',
  3: 'Tamsa / Tons river region (approx.)',
  4: 'Near Singraur, Prayagraj region',
  5: 'Prayagraj, Uttar Pradesh',
  6: 'Chitrakoot, Uttar Pradesh–Madhya Pradesh',
  7: 'Central and eastern India (broad region)',
  8: 'Chitrakoot region (traditional association)',
  9: 'Nashik / Dandakaranya region (debated)',
  10: 'Nashik, Maharashtra',
  11: 'Nashik region (traditional association)',
  12: 'Southern forest route (approximate region)',
  13: 'Pampa region (traditional association)',
  14: 'Koppal district, Karnataka',
  15: 'Hampi–Anegundi, Karnataka',
  16: 'Hampi–Anegundi, Karnataka',
  17: 'Deccan to southern coast (broad region)',
  18: 'Eastern Ghats / southern coast (debated)',
  19: 'Sri Lanka (exact epic site debated)',
  20: 'Rameswaram, Tamil Nadu',
  21: 'Rameswaram Island, Tamil Nadu',
  22: 'Palk Strait, India–Sri Lanka',
  23: 'Lanka region (exact site unresolved)',
  24: 'Sri Lanka (epic site debated)',
  25: 'Sri Lanka (epic site debated)',
  26: 'Lanka to northern India (narrative route)',
  27: 'Prayagraj, Uttar Pradesh',
  28: 'Near Ayodhya, Uttar Pradesh (traditional)',
  29: 'Ayodhya, Uttar Pradesh',
};

export function getPresentDayName(locationOrId) {
  const id = typeof locationOrId === 'number' ? locationOrId : locationOrId?.id;
  return presentDayNames[id] || 'Present-day identification varies';
}

export function formatLocationLabel(location) {
  return location.name + ' (' + getPresentDayName(location) + ')';
}
