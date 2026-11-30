// One timeline for picture, score, foley and subtitles (film seconds).
export const DUR = 57.0;
export const CUE = {
  // Act I · map
  title: 2.6, measure0: 3.4, measure1: 5.4, cut0: 6.4, cut1: 7.6, sound: 9.2, band: 10.2, push0: 12.2, diss0: 13.1, diss1: 13.9,
  // Act II · photos printed on the board
  photos: [14.3, 15.25, 16.2, 17.15, 18.1], big: 18.9, crane0: 20.8,
  // Act III · simulation
  hero: 21.8, cast0: 25.2, cast1: 27.4, run0: 27.6, slow0: 36.6, slow1: 40.6, focus0: 40.8, focus1: 42.0, run1: 44.2,
  chart0: 44.3, walk1: 48.6, still: 51.8,
};
// film time → sim minutes (monotone): fast at first, slow motion as the 40 m diver reaches reserve (~18 min), then fast to 60 min
export const SIMKEYS = [[27.6, 0], [31.0, 7], [36.6, 16.4], [38.6, 17.9], [40.6, 19.2], [42.0, 28], [44.2, 61]];
export const VO = [
  { id: 'v01', t: 0.5 }, { id: 'v02', t: 6.8 }, { id: 'v03', t: 9.8 },
  { id: 'v04', t: 14.2 }, { id: 'v05', t: 18.5 }, { id: 'v06', t: 22.4 },
  { id: 'v07', t: 28.0 }, { id: 'v08', t: 37.4 }, { id: 'v09', t: 45.0 }, { id: 'v10', t: 51.0 },
];
// music sections (bpm) for the score
export const SECS = [
  { id: 'map', t: 0, bpm: 84 }, { id: 'photos', t: 13.9, bpm: 96 }, { id: 'sim', t: 27.6, bpm: 112 },
  { id: 'hush', t: 36.6, bpm: 112 }, { id: 'chart', t: 42.0, bpm: 96 }, { id: 'end', t: 51.8, bpm: 96 },
];
