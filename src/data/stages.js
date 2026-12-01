export const stages = [
  { id: 0, title: 'Early life', shortTitle: 'Early life', start: 0, end: 1, subtitle: 'Ayodhya and Mithila' },
  { id: 1, title: 'Beginning of exile', shortTitle: 'The exile', start: 2, end: 6, subtitle: 'The first forest passage' },
  { id: 2, title: 'Forest journey', shortTitle: 'Forest journey', start: 7, end: 13, subtitle: 'Across the great forests' },
  { id: 3, title: 'Kishkindha and Hanuman', shortTitle: 'Kishkindha', start: 14, end: 16, subtitle: 'An alliance is formed' },
  { id: 4, title: "Hanuman's journey", shortTitle: "Hanuman's journey", start: 17, end: 19, subtitle: 'The search reaches Lanka' },
  { id: 5, title: 'Ram Setu', shortTitle: 'Ram Setu', start: 20, end: 22, subtitle: 'The ocean crossing' },
  { id: 6, title: 'Lanka war', shortTitle: 'Lanka war', start: 23, end: 25, subtitle: 'The great battle' },
  { id: 7, title: 'Return to Ayodhya', shortTitle: 'The return', start: 26, end: 29, subtitle: 'Homecoming and coronation' },
];

export const routeGroups = [
  { id: 'forest', label: 'Forest journey', color: '#c77c3d', locationIds: Array.from({ length: 18 }, (_, index) => index), dashed: false },
  { id: 'hanuman', label: "Hanuman's ocean leap", color: '#bb9a63', locationIds: [17, 18, 19], dashed: true },
  { id: 'bridge', label: 'Ram Setu and Lanka', color: '#4f9690', locationIds: [16, 17, 18, 20, 21, 22, 23, 24, 25], dashed: false },
  { id: 'return', label: 'Return to Ayodhya', color: '#78a39a', locationIds: [25, 26, 27, 28, 29], dashed: true },
];