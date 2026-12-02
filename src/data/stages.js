import { ramSetuGeometry, ramSetuGeometryMetadata } from './geography/ramSetu.js';

export const chapters = [
  { id: 0, title: 'Early life', shortTitle: 'Early life', start: 0, end: 1, subtitle: 'Ayodhya and Mithila' },
  { id: 1, title: 'Beginning of exile', shortTitle: 'The exile', start: 2, end: 6, subtitle: 'The first forest passage' },
  { id: 2, title: 'Forest journey', shortTitle: 'Forest journey', start: 7, end: 13, subtitle: 'Across the great forests' },
  { id: 3, title: 'Kishkindha and Hanuman', shortTitle: 'Kishkindha', start: 14, end: 16, subtitle: 'An alliance is formed' },
  { id: 4, title: "Hanuman's journey", shortTitle: "Hanuman's journey", start: 17, end: 19, subtitle: 'The search reaches Lanka' },
  { id: 5, title: 'Ram Setu', shortTitle: 'Ram Setu', start: 20, end: 22, subtitle: 'The ocean crossing' },
  { id: 6, title: 'Lanka war', shortTitle: 'Lanka war', start: 23, end: 25, subtitle: 'The great battle' },
  { id: 7, title: 'Return to Ayodhya', shortTitle: 'The return', start: 26, end: 29, subtitle: 'Homecoming and coronation' },
  { id: 8, title: "Sita's exile", shortTitle: "Sita's exile", start: 30, end: 33, subtitle: 'Gomati, Ganga and Valmiki’s refuge' },
  { id: 9, title: "Life at Valmiki's hermitage", shortTitle: 'The twins', start: 34, end: 35, subtitle: 'The birth and upbringing of Lava and Kusha' },
  { id: 10, title: 'The Ramayana at the sacrifice', shortTitle: 'The Ramayana song', start: 36, end: 36, subtitle: 'The twins sing before Rama' },
  { id: 11, title: "Sita's final return", shortTitle: "Sita's return", start: 37, end: 37, subtitle: 'The Earth receives Sita' },
  { id: 12, title: 'The legacy of Lava and Kusha', shortTitle: 'The next generation', start: 38, end: 40, subtitle: 'The two sons and their separate kingdoms' },
];

// Legacy export retained for existing consumers.
export const stages = chapters;

// Each connection links two verified present-day anchors. Story stops without
// a defensible modern point remain in the narrative but do not break the line.
// Narrative links are deliberately dashed: they visualize the story and are
// not claims about a proven historical travel track.
export const routeGroups = [
  {
    id: 'beginning',
    label: 'The beginning',
    color: '#c58a4d',
    type: 'narrative',
    connections: [[0, 1], [1, 2]],
  },
  {
    id: 'forest',
    label: 'The forest journey',
    color: '#c58a4d',
    type: 'narrative',
    connections: [[2, 4], [4, 5], [5, 6], [6, 8], [8, 10], [10, 14], [14, 15], [15, 16]],
  },
  {
    id: 'hanuman',
    label: "Hanuman's journey to Lanka",
    color: '#5c9891',
    type: 'narrative',
    connections: [[16, 19]],
  },
  {
    id: 'army',
    label: 'The southern army journey',
    color: '#c58a4d',
    type: 'narrative',
    connections: [[16, 20], [20, 21]],
  },
  {
    id: 'ram-setu-feature',
    label: "Adam's Bridge / Ram Setu",
    color: '#82b6a4',
    type: 'geographic-feature',
    geometry: ramSetuGeometry,
    geometryMetadata: ramSetuGeometryMetadata,
  },
  {
    id: 'return',
    label: 'The return home',
    color: '#78a39a',
    type: 'narrative',
    connections: [[19, 27], [27, 28], [28, 29]],
  },
  {
    id: 'sita-exile',
    label: "Sita's exile",
    color: '#bd8a7e',
    type: 'narrative',
    connections: [[30, 33]],
  },
  {
    id: 'twins-to-ayodhya',
    label: 'Lava and Kusha to Ayodhya',
    color: '#8f9e79',
    type: 'narrative',
    connections: [[35, 36]],
  },
  {
    id: 'lava-legacy',
    label: "Lava's route",
    color: '#5c9891',
    type: 'narrative',
    connections: [[38, 40]],
  },
];

// Animation follows the same graph as the static route layer. A leg may span
// story stops without pins, but every animated waypoint is a verified point.
// Kusha's unresolved destination intentionally has no animated path.
export const journeyLegs = [
  { fromIndex: 0, toIndex: 1, waypointIds: [0, 1], color: '#c58a4d', label: 'Ayodhya to Mithila' },
  { fromIndex: 1, toIndex: 2, waypointIds: [1, 2], color: '#c58a4d', label: 'Return to Ayodhya' },
  { fromIndex: 3, toIndex: 4, waypointIds: [2, 4], color: '#c58a4d', label: 'Ayodhya to Shringverpur' },
  { fromIndex: 4, toIndex: 5, waypointIds: [4, 5], color: '#c58a4d', label: 'Shringverpur to Bharadwaj Ashram' },
  { fromIndex: 5, toIndex: 6, waypointIds: [5, 6], color: '#c58a4d', label: 'Prayagraj to Chitrakoot' },
  { fromIndex: 7, toIndex: 8, waypointIds: [6, 8], color: '#c58a4d', label: 'Across the Chitrakoot region' },
  { fromIndex: 9, toIndex: 10, waypointIds: [8, 10], color: '#c58a4d', label: 'Towards Panchavati' },
  { fromIndex: 11, toIndex: 14, waypointIds: [10, 14], color: '#c58a4d', label: 'Towards Pampa and Kishkindha' },
  { fromIndex: 14, toIndex: 15, waypointIds: [14, 15], color: '#5c9891', label: 'Pampa to Rishyamukha' },
  { fromIndex: 15, toIndex: 16, waypointIds: [15, 16], color: '#5c9891', label: 'The Kishkindha alliance' },
  { fromIndex: 17, toIndex: 19, waypointIds: [16, 19], color: '#5c9891', label: "Hanuman's journey to Lanka" },
  { fromIndex: 19, toIndex: 20, waypointIds: [19, 16, 20], color: '#c58a4d', label: 'Return to the southern army' },
  { fromIndex: 20, toIndex: 21, waypointIds: [20, 21], color: '#c58a4d', label: 'Towards Dhanushkodi' },
  { fromIndex: 21, toIndex: 22, geometry: ramSetuGeometry, waypointIds: [], color: '#82b6a4', label: 'Dhanushkodi to Talaimannar' },
  { fromIndex: 26, toIndex: 27, waypointIds: [19, 27], color: '#78a39a', label: 'The return to Bharadwaj Ashram' },
  { fromIndex: 27, toIndex: 28, waypointIds: [27, 28], color: '#78a39a', label: 'Bharadwaj Ashram to Nandigram' },
  { fromIndex: 28, toIndex: 29, waypointIds: [28, 29], color: '#78a39a', label: 'Nandigram to Ayodhya' },
  { fromIndex: 31, toIndex: 33, waypointIds: [30, 33], color: '#bd8a7e', label: "Sita's journey to Valmiki Ashram" },
  { fromIndex: 35, toIndex: 36, waypointIds: [35, 36], color: '#8f9e79', label: 'The twins return to Ayodhya' },
  { fromIndex: 38, toIndex: 40, waypointIds: [38, 40], color: '#5c9891', label: "Lava's separate northern route" },
];
