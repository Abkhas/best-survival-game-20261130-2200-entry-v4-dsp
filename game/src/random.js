// GREYMAW v4b "THE PACK HUNTS IN 3D" — random.js
// Seeded randomness only. No Math.random anywhere in the game: every
// number the sheets show must reproduce exactly from the seed, so the
// cover is frozen and the dossier matches across runs.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A deterministic pick from an array using the seeded rng.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Deterministic range [min, max) from the seeded rng.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
