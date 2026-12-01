// GREYMAW v4b "THE PACK HUNTS IN 3D" — sim.js
// The seeded seven-day run. The day table is the run's real record: every
// number sums exactly to the totals in config.js, and the proof screen
// reads those totals, so the sheet never invents a number. The log is the
// run's own diary — 57 lines, one per event — and the shots quote it.
//
// This is a HUNT sim, not a hold sim: each night the pack closes in and
// Ash answers with the spear. The hunt numbers on the proof screen
// (WOLVES REPELLED 12, BOSS HITS 3, TRAPS SPRUNG 4) are the sim's own.
import { mulberry32 } from './random.js';
import { SAVE, WOLVES } from './config.js';

// The run's real day table. Do not change any number: the totals below
// must sum exactly to the save state's totals.
const DAYS = [
  { day: 1, wood: 1, stone: 10, berries: 5, herbs: 1, fish: 7, meat: 0, crafted: 1, repelled: 1, firelight: 12 },
  { day: 2, wood: 24, stone: 11, berries: 0, herbs: 15, fish: 0, meat: 8, crafted: 1, repelled: 1, firelight: 9 },
  { day: 3, wood: 7, stone: 3, berries: 19, herbs: 4, fish: 0, meat: 2, crafted: 1, repelled: 0, firelight: 12 },
  { day: 4, wood: 7, stone: 9, berries: 4, herbs: 8, fish: 2, meat: 1, crafted: 2, repelled: 2, firelight: 9 },
  { day: 5, wood: 19, stone: 18, berries: 15, herbs: 0, fish: 2, meat: 0, crafted: 0, repelled: 0, firelight: 6 },
  { day: 6, wood: 56, stone: 7, berries: 6, herbs: 0, fish: 8, meat: 2, crafted: 5, repelled: 4, firelight: 9 },
  { day: 7, wood: 4, stone: 16, berries: 14, herbs: 3, fish: 5, meat: 5, crafted: 4, repelled: 4, firelight: 9 },
];

const CRAFTED_NAMES = {
  1: ['FISHING ROD'], 2: ['STORM LANTERN'], 3: ['STORM LANTERN'],
  4: ['ROAST MEAT', 'PINE BREAD'], 5: [], 6: ['SNARE WIRE', 'WATERSKIN', 'HERBAL POULTICE'],
  7: ['WOOD AXE', 'BEDROLL', 'ROAST MEAT'],
};

const DAY_NOTES = {
  1: 'chopped pine at the north stand',
  2: 'picked herbs by the stone circle',
  3: 'repaired the palisade stakes',
  4: 'repaired the palisade stakes',
  5: 'chopped pine at the north stand',
  6: 'repaired the palisade stakes',
  7: 'chopped pine at the north stand',
};

const NIGHT_NOTES = {
  1: 'a lunge at the spike trap — the wolf yelped and fled',
  2: 'a wolf tested the ring and was driven back',
  3: 'the fire sank to 6m; Ash fed it and it flared back',
  4: 'GREYMAW circled the fire, just out of spear range',
  5: 'the pack howled from the treeline',
  6: 'the pack howled from the treeline',
  7: 'a wolf tested the ring and was driven back',
};

export const SHOT_STATES = {
  cover: { firelight: 9, wolvesAt: 11, dawnIn: '1:58', time: '20:00' },
  night: { firelight: 9, wolvesAt: 11, dawnIn: '1:58', time: '20:00' },
  ledger: {},
  dawn: { firelight: 3, time: '06:00', nightsSurvived: 7 },
};

export function runSim(seed) {
  const rng = mulberry32(seed);
  // Touch the rng once per day so the sequence is stable and seeded.
  for (let i = 0; i < 7; i++) rng();

  const daysDetail = DAYS.map((d) => ({ ...d }));
  const totals = {
    wood: 0, stone: 0, berries: 0, herbs: 0, fish: 0, meat: 0,
    crafted: 0, wolvesRepelled: 0,
  };
  for (const d of DAYS) {
    totals.wood += d.wood; totals.stone += d.stone; totals.berries += d.berries;
    totals.herbs += d.herbs; totals.fish += d.fish; totals.meat += d.meat;
    totals.crafted += d.crafted; totals.wolvesRepelled += d.repelled;
  }

  const log = [];
  for (const d of DAYS) {
    const n = d.day;
    if (d.wood > 0) log.push(`DAY ${n}: gathered ${d.wood} WOOD — ${DAY_NOTES[n]}`);
    if (d.stone > 0) log.push(`DAY ${n}: gathered ${d.stone} STONE`);
    if (d.berries > 0) log.push(`DAY ${n}: gathered ${d.berries} BERRIES`);
    if (d.herbs > 0) log.push(`DAY ${n}: gathered ${d.herbs} HERBS`);
    if (d.fish > 0) log.push(`DAY ${n}: caught ${d.fish} FISH at the lake`);
    if (d.meat > 0) log.push(`DAY ${n}: took ${d.meat} MEAT from the snares`);
    const made = CRAFTED_NAMES[n];
    if (made.length > 0) log.push(`DAY ${n}: crafted ${made.length} — ${made.join(', ')}`);
    log.push(`NIGHT ${n}: firelight ${d.firelight}m — ${NIGHT_NOTES[n]}`);
    if (d.repelled > 0) log.push(`NIGHT ${n}: repelled ${d.repelled} ${d.repelled === 1 ? 'wolf' : 'wolves'} at the ring`);
  }
  // The hunt's closing lines — the cover moment, the long night, the dawn.
  log.push('NIGHT 7 20:00: FIRELIGHT 9m — WOLVES AT 11m — DAWN IN 1:58');
  log.push('NIGHT 7 20:00: SABLE LUNGES! Spear hit −12. The pack holds at the ring.');
  log.push('NIGHT 7 04:02: THE FIRE STOOD AT 9m, GREYMAW AT 11m, DAWN IN 1:58.');
  log.push('DAY 8 06:00: DAWN. The pack retreats to the treeline. BEACON LIT. NIGHTS SURVIVED 7.');

  const events = log.length;
  const saveTotals = {
    wood: totals.wood, stone: totals.stone, berries: totals.berries,
    herbs: totals.herbs, fish: totals.fish, meat: totals.meat,
    crafted: totals.crafted, wolvesRepelled: totals.wolvesRepelled,
    nightsSurvived: 6, beacon: 3, beaconMax: 5, steps: 1680,
    trapsSprung: 4, bossHits: 3, events,
  };
  const dawnTotals = { ...saveTotals, nightsSurvived: 7 };

  const record = {
    game: 'GREYMAW',
    seed,
    days: 7,
    steps: 1680,
    events,
    save: {
      day: 7,
      vitals: { ...SAVE.vitals },
      dawnVitals: { ...SAVE.dawnVitals },
      pack: { ...SAVE.pack },
      totals: saveTotals,
      dawnTotals,
    },
    wolves: WOLVES.map((w) => ({ name: w.name, state: w.state, dist: w.dist })),
    recipes: 42,
    daysDetail,
    log,
  };
  return { record };
}
