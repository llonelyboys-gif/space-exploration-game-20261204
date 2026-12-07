// data.js — the Ilyra system: every world, site and discovery in Kestrel Reach.
// All names, colours and fiction are original to this game.
export const SYSTEM = {
  name: 'Kestrel Reach',
  star: { name: 'Ilyra', x: 2000, y: 2000, radius: 150 },
  seed: 20261204,
  worldSize: 4200,
};

export const HOME_STATION = {
  id: 'halcyon',
  kind: 'station',
  name: 'Halcyon Gate',
  blurb: 'Home station. Refuel here, sell samples, end the survey.',
  x: 2000,
  y: 3450,
  radius: 70,
};

// Planets: position in world units, radius, palette, resource and survey text.
export const PLANETS = [
  {
    id: 'veyl',
    name: 'Veyl',
    kind: 'planet',
    x: 1150,
    y: 950,
    radius: 95,
    sky: '#c98a3d',
    ground: '#a8662a',
    groundDark: '#7a4a1e',
    accent: '#e8b25c',
    resource: 'Ferrite',
    resourceUnit: 't',
    surveyText: 'Dune seas of rust-red sand. Ferrite veins glitter in the troughs.',
    surfaceNote: 'Drive the rover over the glowing Ferrite nodes.',
    samples: 3,
  },
  {
    id: 'thessa',
    name: 'Thessa',
    kind: 'planet',
    x: 2950,
    y: 850,
    radius: 115,
    sky: '#2e7fa8',
    ground: '#1d5a7d',
    groundDark: '#123f5c',
    accent: '#7fd4e8',
    resource: 'Tidal Kelp',
    resourceUnit: 'kg',
    surveyText: 'A world ocean under thin cloud. Bioluminescent kelp rafts drift the shallows.',
    surfaceNote: 'Scoop the glowing kelp rafts from the tidal flats.',
    samples: 3,
  },
  {
    id: 'karg',
    name: 'Karg',
    kind: 'planet',
    x: 3150,
    y: 2750,
    radius: 100,
    sky: '#8a2f1d',
    ground: '#5c1f12',
    groundDark: '#3d130a',
    accent: '#ff7a3c',
    resource: 'Obsidian Glass',
    resourceUnit: 't',
    surveyText: 'Fresh lava flows under a sulphur haze. Obsidian shards cool on black beaches.',
    surfaceNote: 'Collect the cooling Obsidian shards before they sink.',
    samples: 3,
  },
  {
    id: 'mirell',
    name: 'Mirell',
    kind: 'planet',
    x: 850,
    y: 3050,
    radius: 105,
    sky: '#9fc4d8',
    ground: '#6f93a8',
    groundDark: '#4a6a7d',
    accent: '#d8f0ff',
    resource: 'Cryo-ice',
    resourceUnit: 't',
    surveyText: 'Glacier fields under aurora light. Cryo-ice cores hold trapped gases.',
    surfaceNote: 'Drill the pale Cryo-ice cores out of the glacier.',
    samples: 3,
  },
];

export const SITES = [
  {
    id: 'meridian',
    kind: 'wreck',
    name: 'SS Meridian',
    x: 2000,
    y: 1250,
    radius: 46,
    surveyText: 'A derelict survey ship, dark for forty years. Its log core is intact.',
    reward: { credits: 40, note: 'Salvaged the Meridian log core (+40 cr).' },
  },
  {
    id: 'whisper',
    kind: 'anomaly',
    name: 'The Whisper',
    x: 3550,
    y: 1650,
    radius: 55,
    surveyText: 'A signal that answers back a half-second late. Nobody knows what it is.',
    reward: { credits: 60, note: 'Recorded the Whisper signal (+60 cr).' },
  },
];

export const ALL_TARGETS = [HOME_STATION, ...PLANETS, ...SITES];

// Mission tuning: the numbers the win/lose checks read.
export const MISSION = {
  startFuel: 100,
  startHull: 100,
  startCredits: 50,
  fuelPerThrust: 0.022,
  fuelPerSecond: 0.12,
  refuelCostPerUnit: 0.6,
  repairCostPerUnit: 1.2,
  sampleValue: 12,
  rescueCost: 20,
  samplesToWin: 12,
  surveyToWin: 6, // all six targets surveyed
};

export const EVENT_TEXTS = [
  { id: 'flare', title: 'Solar flare', text: 'Ilyra flares — hull plating takes 6 damage.' },
  { id: 'shower', title: 'Micrometeor shower', text: 'Debris rattles the hull. Watch the rocks.' },
  { id: 'signal', title: 'Faint signal', text: 'A repeating pulse from deep space. Logged for the archive.' },
  { id: 'drift', title: 'Calm drift', text: 'Quiet stretch. The crew rests; systems green.' },
];
