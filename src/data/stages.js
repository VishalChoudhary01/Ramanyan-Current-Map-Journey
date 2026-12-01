export const chapters = [
  { id: 0, title: 'Early life', shortTitle: 'Early life', start: 0, end: 1, subtitle: 'Ayodhya and Mithila' },
  { id: 1, title: 'Beginning of exile', shortTitle: 'The exile', start: 2, end: 6, subtitle: 'The first forest passage' },
  { id: 2, title: 'Forest journey', shortTitle: 'Forest journey', start: 7, end: 13, subtitle: 'Across the great forests' },
  { id: 3, title: 'Kishkindha and Hanuman', shortTitle: 'Kishkindha', start: 14, end: 16, subtitle: 'An alliance is formed' },
  { id: 4, title: "Hanuman's journey", shortTitle: "Hanuman's journey", start: 17, end: 19, subtitle: 'The search reaches Lanka' },
  { id: 5, title: 'Ram Setu', shortTitle: 'Ram Setu', start: 20, end: 22, subtitle: 'The ocean crossing' },
  { id: 6, title: 'Lanka war', shortTitle: 'Lanka war', start: 23, end: 25, subtitle: 'The great battle' },
  { id: 7, title: 'Return to Ayodhya', shortTitle: 'The return', start: 26, end: 29, subtitle: 'Homecoming and coronation' },
];

// Legacy export retained for internal consumers; the interface uses "chapters".
export const stages = chapters;

// These are the distinct geographical paths. Shared endpoints are intentional;
// duplicate edges are removed before rendering.
export const routeGroups = [
  { id: 'beginning', label: 'The beginning', color: '#c58a4d', dashed: false, locationIds: [0, 1, 2] },
  { id: 'forest', label: 'The forest journey', color: '#c58a4d', dashed: false, locationIds: Array.from({ length: 15 }, (_, index) => index + 2) },
  { id: 'hanuman', label: "Hanuman's journey to Lanka", color: '#5c9891', dashed: true, locationIds: [16, 17, 18, 19] },
  { id: 'army', label: 'The journey to Lanka', color: '#c58a4d', dashed: false, locationIds: [16, 20, 21, 22, 23, 24, 25] },
  { id: 'return', label: 'The return home', color: '#78a39a', dashed: true, locationIds: [25, 26, 27, 28, 29] },
];

// One playback leg for every adjacent pair in the story.
// After Hanuman reaches Lanka (19), the narrated transition retraces his
// journey to Kishkindha (16), then follows the army's distinct route to Rameswaram (20).
export const journeyLegs = Array.from({ length: 29 }, (_, fromIndex) => {
  if (fromIndex === 19) {
    return {
      fromIndex,
      toIndex: 20,
      waypointIds: [19, 18, 17, 16, 20],
      color: '#c58a4d',
      label: 'Return to the southern army',
    };
  }

  let color = '#c58a4d';
  if (fromIndex >= 16 && fromIndex <= 18) color = '#5c9891';
  if (fromIndex >= 25) color = '#78a39a';

  return {
    fromIndex,
    toIndex: fromIndex + 1,
    waypointIds: [fromIndex, fromIndex + 1],
    color,
    label: 'Continue the journey',
  };
});
