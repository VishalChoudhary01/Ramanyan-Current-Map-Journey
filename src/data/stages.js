import { locations } from './locations.js';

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

// Legacy export retained for internal consumers; the interface uses "chapters".
export const stages = chapters;

// Route paths are independent branches. The two sons depart from the shared
// Ayodhya story point towards separate destinations; they are not joined as a
// single straight line from Kushavati to Shravasti.
export const routeGroups = [
  { id: 'beginning', label: 'The beginning', color: '#c58a4d', dashed: false, locationIds: [0, 1, 2] },
  { id: 'forest', label: 'The forest journey', color: '#c58a4d', dashed: false, locationIds: Array.from({ length: 15 }, (_, index) => index + 2) },
  { id: 'hanuman', label: "Hanuman's journey to Lanka", color: '#5c9891', dashed: true, locationIds: [16, 17, 18, 19] },
  { id: 'army', label: 'The journey to Lanka', color: '#c58a4d', dashed: false, locationIds: [16, 20, 21, 22, 23, 24, 25] },
  { id: 'return', label: 'The return home', color: '#78a39a', dashed: true, locationIds: [25, 26, 27, 28, 29] },
  { id: 'sita-exile', label: "Sita's exile", color: '#bd8a7e', dashed: false, locationIds: [30, 31, 32, 33] },
  { id: 'twins-to-ayodhya', label: 'Lava and Kusha to Ayodhya', color: '#8f9e79', dashed: true, locationIds: [35, 36] },
  { id: 'kusha-legacy', label: "Kusha's route", color: '#c58a4d', dashed: false, locationIds: [38, 39] },
  { id: 'lava-legacy', label: "Lava's route", color: '#5c9891', dashed: true, locationIds: [38, 40] },
];

export const journeyLegs = Array.from({ length: locations.length - 1 }, (_, fromIndex) => {
  if (fromIndex === 19) {
    return { fromIndex, toIndex: 20, waypointIds: [19, 18, 17, 16, 20], color: '#c58a4d', label: 'Return to the southern army' };
  }
  if (fromIndex === 39) {
    // The sons' destinations are two separate branches from Ayodhya, not a
    // continuous route from one capital to the other.
    return { fromIndex, toIndex: 40, waypointIds: [38, 40], color: '#5c9891', label: "Show Lava's separate northern route" };
  }
  let color = '#c58a4d';
  if (fromIndex >= 16 && fromIndex <= 18) color = '#5c9891';
  if (fromIndex >= 25 && fromIndex <= 28) color = '#78a39a';
  if (fromIndex >= 30 && fromIndex <= 32) color = '#bd8a7e';
  if (fromIndex >= 33 && fromIndex <= 35) color = '#8f9e79';
  if (fromIndex >= 38) color = '#c58a4d';
  return {
    fromIndex,
    toIndex: fromIndex + 1,
    waypointIds: [fromIndex, fromIndex + 1],
    color,
    label: fromIndex >= 30 ? 'Continue the Uttara Kanda journey' : 'Continue the journey',
  };
});
