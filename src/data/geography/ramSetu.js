// Computed connector between the documented present-day termini of Adam's Bridge.
// It is not a digitized shoal centerline or a survey-grade hydrographic route.
export const ramSetuGeometry = {
  type: 'LineString',
  endpoints: [
    {
      name: 'Dhanushkodi, India',
      coordinates: [79.42, 9.17],
      source: 'https://www.nature.com/articles/s41597-024-03550-3',
    },
    {
      name: 'Talaimannar, Sri Lanka',
      coordinates: [79.71667, 9.1],
      source: 'https://msi.nga.mil/api/publications/download?key=16694491%2FSFH00000%2FPub173bk.pdf#page=147',
    },
  ],
};

export const ramSetuGeometryMetadata = {
  label: "Adam's Bridge / Ram Setu",
  precision: 'computed-endpoint-connector',
  method: 'A great-circle connection computed from the documented Dhanushkodi–Talaimannar extent. The intermediate line is algorithmic, not manually digitized from the shoals.',
  note: 'The published 10 m bathymetric elevation model is available from its corresponding author upon reasonable request. This overlay is an approximate journey connector, not the actual shoal crest or a navigation route.',
  sources: [
    'https://www.esa.int/media/earth-from-space-adam-s-bridge-en-378203',
    'https://www.nature.com/articles/s41597-024-03550-3',
    'https://msi.nga.mil/api/publications/download?key=16694491%2FSFH00000%2FPub173bk.pdf#page=147',
  ],
};
