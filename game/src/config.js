// Duskwater data: fish species, fishing spots, baits, gear and the day's sky.
// Everything the balance of the game depends on lives here, not in the renderer.

export const VIEW = { w: 1280, h: 720, waterY: 332 };
export const DAY = { startMin: 6 * 60, endMin: 19 * 60, castMinutes: 24, goal: 150 };

// pattern: how render.js paints the flank — 'plain' | 'stripes' | 'spots' | 'shine'
export const SPECIES = [
  { id: 'minnow',  name: 'Glass Minnow',    kg: [0.05, 0.3],  price: 9,   size: 34,  fight: 0.25,
    colors: ['#b9d6d2', '#eef6f2', '#7fa8a4'], pattern: 'shine',   spots: ['jetty', 'mangrove'], hours: [6, 19], weight: 30 },
  { id: 'perch',   name: 'Estuary Perch',   kg: [0.4, 1.6],   price: 11,  size: 58,  fight: 0.45,
    colors: ['#c9a44a', '#f2dfae', '#8a6d2a'], pattern: 'stripes', spots: ['jetty', 'mangrove', 'deep'], hours: [6, 19], weight: 26 },
  { id: 'snapper', name: 'Mangrove Snapper', kg: [0.8, 3.2],  price: 15,  size: 72,  fight: 0.65,
    colors: ['#b5503c', '#f0c8a8', '#7e3226'], pattern: 'plain',   spots: ['mangrove', 'jetty'], hours: [7, 18], weight: 18 },
  { id: 'catfish', name: 'River Catfish',   kg: [1.2, 5.5],   price: 13,  size: 88,  fight: 0.8,
    colors: ['#5c6670', '#c8ccd0', '#39424a'], pattern: 'plain',   whiskers: true,
    spots: ['deep', 'mangrove'], hours: [6, 10], weight: 12 },
  { id: 'trevally', name: 'Blue Trevally',  kg: [1.5, 6.0],   price: 17,  size: 92,  fight: 1.0,
    colors: ['#2e6f9e', '#cfe8f4', '#1d4a6b'], pattern: 'shine',   spots: ['deep', 'jetty'], hours: [9, 17], weight: 11 },
  { id: 'grouper', name: 'Spotted Grouper', kg: [2.0, 8.0],   price: 19,  size: 104, fight: 1.15,
    colors: ['#6b5a43', '#d9c8a4', '#463a2a'], pattern: 'spots',   spots: ['deep'], hours: [6, 19], weight: 8 },
  { id: 'tarpon',  name: 'Silver Tarpon',   kg: [4.0, 14.0],  price: 22,  size: 128, fight: 1.45,
    colors: ['#9fb8c4', '#f4fafc', '#5f7f8f'], pattern: 'shine',   leaps: true,
    spots: ['deep', 'jetty'], hours: [16, 19], weight: 6 },
  { id: 'koi',     name: 'Golden Koi',      kg: [0.6, 2.4],   price: 60,  size: 66,  fight: 0.7,
    colors: ['#e8a91c', '#fff0c0', '#b57a0e'], pattern: 'spots',   spots: ['mangrove'], hours: [6, 8], weight: 2 },
];

export const SPOTS = [
  { id: 'jetty',    name: 'Old Jetty',     blurb: 'Perch and minnows under the planks; tarpon roll here at dusk.',
    water: ['#2e6f7e', '#12333f'], depth: [380, 620] },
  { id: 'mangrove', name: 'Mangrove Roots', blurb: 'Snapper hide in the roots. A golden koi shows at first light.',
    water: ['#3a7a5e', '#14382a'], depth: [370, 600] },
  { id: 'deep',     name: 'Deep Channel',  blurb: 'Grouper and trevally in the current. Bring a strong line.',
    water: ['#27567e', '#0d2438'], depth: [400, 665] },
];

export const BAITS = [
  { id: 'worm',   name: 'Garden Worm',  cost: 0,  pack: 5,  pull: 1.0,  blurb: 'Honest bait. Everything nibbles, nothing rushes.' },
  { id: 'shrimp', name: 'River Shrimp', cost: 8,  pack: 5,  pull: 1.7,  blurb: 'Bites come faster and bigger fish notice.' },
  { id: 'lure',   name: 'Glow Lure',    cost: 18, pack: 3,  pull: 2.6,  blurb: 'Pulses in dark water. Predators cannot resist.' },
];

export const GEAR = [
  { id: 'rod',  name: 'Rod',  levels: ['Bamboo Rod', 'Glass Rod', 'Carbon Rod'],
    costs: [0, 40, 95], blurb: 'Longer casts reach deeper, richer water.' },
  { id: 'reel', name: 'Reel', levels: ['Wooden Spool', 'Brass Reel', 'Tournament Reel'],
    costs: [0, 35, 85], blurb: 'Reels line in faster during a fight.' },
  { id: 'line', name: 'Line', levels: ['Twine Line', 'Braided Line', 'Titan Line'],
    costs: [0, 30, 80], blurb: 'Tolerates more tension before it snaps.' },
];

// Sky and light for each stretch of the day, keyed by the hour it starts.
export const SKY = [
  { from: 6,  name: 'Dawn',      top: '#7d8fb8', mid: '#e8a87c', low: '#f7d9a8', sun: '#ffd9a0', sunY: 268, glow: 0.9 },
  { from: 8,  name: 'Morning',   top: '#6db3d8', mid: '#a8d4e8', low: '#e8f2e2', sun: '#fff3c8', sunY: 150, glow: 0.55 },
  { from: 11, name: 'Midday',    top: '#4a9fd8', mid: '#8fcbe8', low: '#dff0ea', sun: '#fffbe0', sunY: 84,  glow: 0.4 },
  { from: 14, name: 'Afternoon', top: '#5d9ec4', mid: '#b5d4c8', low: '#f2e2b0', sun: '#ffe9b0', sunY: 168, glow: 0.6 },
  { from: 17, name: 'Dusk',      top: '#4a4470', mid: '#c96a5e', low: '#f7b267', sun: '#ffb26b', sunY: 292, glow: 1.0 },
];

export function skyAt(minutes) {
  const hour = minutes / 60;
  let sky = SKY[0];
  for (const band of SKY) if (hour >= band.from) sky = band;
  return sky;
}

export function clockText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) ?? SPECIES[0];
}

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) ?? SPOTS[0];
}
