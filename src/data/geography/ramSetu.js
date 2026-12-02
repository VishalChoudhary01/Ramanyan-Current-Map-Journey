// Generalized map trace of the present-day Adam's Bridge / Ram Setu shoal corridor.
// The line follows the broad alignment visible in published Sentinel-2 imagery.
// It is not a survey-grade hydrographic centerline or a reconstruction of an epic-era structure.
export const ramSetuGeometry = {
  type: 'LineString',
  coordinates: [
    [79.4200, 9.1700],
    [79.4460, 9.1550],
    [79.4720, 9.1400],
    [79.5000, 9.1250],
    [79.5280, 9.1110],
    [79.5550, 9.1000],
    [79.5810, 9.0930],
    [79.6080, 9.0920],
    [79.6350, 9.0950],
    [79.6610, 9.1000],
    [79.6860, 9.1050],
    [79.7050, 9.1050],
    [79.71667, 9.1000],
  ],
};

export const ramSetuGeometryMetadata = {
  label: "Adam's Bridge / Ram Setu",
  precision: 'generalized-satellite-trace',
  method: 'Generalized alignment traced from published Sentinel-2 imagery and cross-checked against the published Dhanushkodi–Talaimannar extent.',
  note: 'This is a geographic feature overlay, not a navigational route, hydrographic chart, or claim that the entire shoal chain is above sea level.',
  sources: [
    'https://www.esa.int/media/earth-from-space-adam-s-bridge-en-378203',
    'https://www.nature.com/articles/s41598-024-65908-2',
    'https://lpr.adb.org/sites/default/files/resource/429/sri-lanka-national-physical-planning-policy-and-plan.pdf.pdf#page=94',
  ],
};
