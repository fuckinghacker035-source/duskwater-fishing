// Duskwater world: the fish that swim under the surface and what bites where.
// Pure simulation — render.js draws whatever this module keeps alive.

import { SPECIES, VIEW, spotById } from './config.js';

// Small seeded RNG so screenshot staging and tests are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function pickSpecies(spotId, minutes, baitPull, rng) {
  const hour = minutes / 60;
  const pool = [];
  for (const sp of SPECIES) {
    if (!sp.spots.includes(spotId)) continue;
    if (hour < sp.hours[0] || hour >= sp.hours[1]) continue;
    // Better bait skews the table toward heavy, valuable fish.
    const lureBonus = Math.pow(sp.price / 10, (baitPull - 1) * 0.9);
    pool.push({ sp, w: sp.weight * lureBonus });
  }
  if (!pool.length) return SPECIES[0];
  let total = 0;
  for (const p of pool) total += p.w;
  let roll = rng() * total;
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p.sp; }
  return pool[pool.length - 1].sp;
}

export function rollWeight(species, rng) {
  const [lo, hi] = species.kg;
  // Skew small: most fish are ordinary, a few are the story you tell.
  const kg = lo + (hi - lo) * Math.pow(rng(), 1.6);
  return Math.round(kg * 100) / 100;
}

export function priceOf(species, kg) {
  return Math.max(1, Math.round(species.price * kg));
}

let nextFishId = 1;

export function spawnFish(spotId, minutes, rng, x = null) {
  const spot = spotById(spotId);
  const species = pickSpecies(spotId, minutes, 1, rng);
  const dir = rng() < 0.5 ? 1 : -1;
  return {
    id: nextFishId++,
    species,
    kg: rollWeight(species, rng),
    x: x ?? (420 + rng() * 800),
    y: spot.depth[0] + rng() * (spot.depth[1] - spot.depth[0]),
    homeY: 0,
    dir,
    speed: 14 + rng() * 26,
    phase: rng() * Math.PI * 2,
    mood: 'cruise', // cruise | curious | hooked | fleeing
    turnIn: 2 + rng() * 5,
  };
}

export function stockPond(spotId, minutes, rng, count = 9) {
  const fish = [];
  for (let i = 0; i < count; i++) fish.push(spawnFish(spotId, minutes, rng));
  for (const f of fish) f.homeY = f.y;
  return fish;
}

// Advance every free-swimming fish; the hooked one is driven by main.js.
export function updateFish(fish, dt, t, bobber) {
  for (const f of fish) {
    if (f.mood === 'hooked') continue;
    f.phase += dt * (2.2 + f.speed / 18);
    f.turnIn -= dt;
    if (f.mood === 'curious' && bobber) {
      const tx = bobber.x + (f.dir > 0 ? -f.species.size * 0.55 : f.species.size * 0.55);
      const ty = bobber.y + 46;
      const dx = tx - f.x;
      const dy = ty - f.y;
      f.dir = dx >= 0 ? 1 : -1;
      const dist = Math.hypot(dx, dy) || 1;
      const swim = Math.min(dist, dt * 90);
      f.x += (dx / dist) * swim;
      f.y += (dy / dist) * swim + Math.sin(t * 3 + f.phase) * dt * 6;
    } else {
      if (f.turnIn <= 0) {
        f.turnIn = 2.5 + Math.random() * 5;
        if (Math.random() < 0.45) f.dir *= -1;
        f.homeY = Math.max(368, Math.min(672, f.homeY + (Math.random() - 0.5) * 130));
      }
      const fleeBoost = f.mood === 'fleeing' ? 3.2 : 1;
      f.x += f.dir * f.speed * fleeBoost * dt;
      f.y += (f.homeY - f.y) * dt * 0.6 + Math.sin(t * 1.7 + f.phase) * dt * 9;
      if (f.x < 330) { f.x = 330; f.dir = 1; }
      if (f.x > VIEW.w - 40) { f.x = VIEW.w - 40; f.dir = -1; }
      if (f.mood === 'fleeing' && Math.random() < dt * 0.5) f.mood = 'cruise';
    }
  }
}

export function makeRipple(x, y, big = false) {
  return { x, y, r: big ? 10 : 4, alpha: 0.75, big };
}

export function updateRipples(ripples, dt) {
  for (const r of ripples) {
    r.r += dt * (r.big ? 90 : 46);
    r.alpha -= dt * (r.big ? 0.9 : 1.3);
  }
  return ripples.filter((r) => r.alpha > 0.02);
}

export function makeSplash(x, y, power = 1) {
  const drops = [];
  const n = Math.round(16 * power);
  for (let i = 0; i < n; i++) {
    drops.push({
      x, y,
      vx: (Math.random() - 0.5) * 260 * power,
      vy: -(120 + Math.random() * 240) * power,
      r: 1.5 + Math.random() * 3,
    });
  }
  return drops;
}

export function updateSplashes(drops, dt) {
  for (const d of drops) {
    d.vy += 900 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
  }
  return drops.filter((d) => d.y < VIEW.waterY + 26);
}
