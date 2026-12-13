// Duskwater main: the day loop — cast, wait, read the bite, fight the fish,
// log the catch, spend the money, and do it again before dusk.

import { VIEW, DAY, BAITS, GEAR, speciesById, spotById } from './config.js';
import { makeRng, pickSpecies, rollWeight, priceOf, stockPond, spawnFish,
  updateFish, makeRipple, updateRipples, makeSplash, updateSplashes } from './world.js';
import { drawScene, rodTip } from './render.js';
import { wakeAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const rng = makeRng(Number(params.get('seed') ?? 20261213));

const s = {
  t: 0,
  mode: 'idle', // idle | charging | casting | waiting | bite | fighting | caught | dayend
  panel: null, // null | shop | log
  spot: 'jetty',
  minutes: DAY.startMin + 10,
  money: 25,
  caught: 0,
  dayWorth: 0,
  log: [],
  baitId: 'worm',
  baitCount: { worm: 10, shrimp: 0, lure: 0 },
  gear: { rod: 0, reel: 0, line: 0 },
  fish: [],
  ripples: [],
  drops: [],
  buttons: [],
  power: 0,
  powerDir: 1,
  bobber: null,
  bobberDip: 0,
  lineTarget: null,
  castFrom: null,
  castTo: null,
  castT: 0,
  waitT: 0,
  nibbleAt: [],
  biteWindow: 0,
  curious: null,
  hooked: null,
  tension: 0,
  fightDist: 100,
  surge: false,
  surgeT: 0,
  leapT: 0,
  banner: '',
  bannerColor: '#f2b33d',
  bannerT: 0,
  message: '',
  messageT: 0,
  hint: '',
  catchCard: null,
  catchT: 0,
  holding: false,
  reelClickT: 0,
};

function bait() { return BAITS.find((b) => b.id === s.baitId); }

function say(message, seconds = 3.2) {
  s.message = message;
  s.messageT = seconds;
}

function shout(banner, color = '#f2b33d', seconds = 1.6) {
  s.banner = banner;
  s.bannerColor = color;
  s.bannerT = seconds;
}

function restock() {
  s.fish = stockPond(s.spot, s.minutes, rng, 9);
}

function setSpot(spotId) {
  if (s.mode === 'fighting' || s.mode === 'casting') return;
  s.spot = spotId;
  s.mode = 'idle';
  s.bobber = null;
  s.lineTarget = null;
  s.curious = null;
  restock();
  say(`${spotById(spotId).name} — ${spotById(spotId).blurb}`, 4.2);
}

function ensureBait() {
  if (s.baitCount[s.baitId] > 0) return true;
  const owned = BAITS.find((b) => s.baitCount[b.id] > 0);
  if (owned) {
    s.baitId = owned.id;
    say(`Out of that bait — ${owned.name} is on the hook now.`);
    return true;
  }
  s.panel = 'shop';
  say('No bait left. Garden worms are free at Mabel\u2019s.', 4);
  sfx.denied();
  return false;
}

function startCharge() {
  if (!ensureBait()) return;
  s.mode = 'charging';
  s.power = 0;
  s.powerDir = 1;
  s.catchCard = null;
}

function releaseCast() {
  const rodBonus = s.gear.rod * 90;
  const targetX = 500 + s.power * (560 + rodBonus);
  const rod = rodTip(s);
  s.castFrom = { ...rod.tip };
  s.castTo = { x: Math.min(1210, targetX), y: VIEW.waterY + 4 };
  s.castT = 0;
  s.mode = 'casting';
  s.baitCount[s.baitId] -= 1;
  s.minutes = Math.min(DAY.endMin, s.minutes + DAY.castMinutes);
  sfx.castWhoosh();
}

function landCast() {
  s.bobber = { ...s.castTo };
  s.lineTarget = s.bobber;
  s.mode = 'waiting';
  s.ripples.push(makeRipple(s.bobber.x, VIEW.waterY + 6, true));
  s.drops.push(...makeSplash(s.bobber.x, VIEW.waterY + 2, 0.7));
  sfx.splash(false);

  // One fish takes an interest; better bait and deeper water draw better fish.
  const depthBonus = (s.bobber.x - 500) / 700;
  const species = pickSpecies(s.spot, s.minutes, bait().pull + depthBonus, rng);
  const fish = spawnFish(s.spot, s.minutes, rng, s.bobber.x + (rng() < 0.5 ? -260 : 260));
  fish.species = species;
  fish.kg = rollWeight(species, rng);
  fish.mood = 'curious';
  s.fish.push(fish);
  s.curious = fish;

  const baseWait = 5.2 / bait().pull;
  const biteAt = baseWait * (0.55 + rng() * 0.9);
  s.waitT = 0;
  s.nibbleAt = [biteAt * 0.45, biteAt * 0.72, biteAt].filter(() => rng() < 0.85);
  if (!s.nibbleAt.length) s.nibbleAt = [biteAt];
  s.biteAt = biteAt;
}

function startBite() {
  s.mode = 'bite';
  s.biteWindow = 0.95;
  s.bobberDip = 20;
  shout('BITE!', '#ffdf6b', 0.95);
  s.ripples.push(makeRipple(s.bobber.x, VIEW.waterY + 6, true));
  s.drops.push(...makeSplash(s.bobber.x, VIEW.waterY + 2, 0.9));
  sfx.bite();
}

function hookFish() {
  const fish = s.curious;
  if (!fish) return;
  fish.mood = 'hooked';
  s.hooked = fish;
  s.curious = null;
  s.mode = 'fighting';
  s.tension = 34;
  s.fightDist = Math.max(38, Math.min(100, (s.bobber.x - 430) / 7.4));
  s.surge = false;
  s.surgeT = 1.6 + rng() * 1.8;
  s.leapT = 2.4;
  s.bobber = null;
  shout('FISH ON!', '#9fe8b0', 1.5);
  sfx.hook();
  s.drops.push(...makeSplash(fish.x, VIEW.waterY + 2, 1.1));
}

function scareFish(reason) {
  if (s.curious) {
    s.curious.mood = 'fleeing';
    s.curious.dir = s.curious.x < 760 ? -1 : 1;
    s.curious = null;
  }
  s.mode = 'idle';
  s.bobber = null;
  s.lineTarget = null;
  say(reason);
}

function landFish() {
  const fish = s.hooked;
  const value = priceOf(fish.species, fish.kg);
  const rare = fish.species.price >= 22 || fish.kg > fish.species.kg[1] * 0.8;
  s.money += value;
  s.dayWorth += value;
  s.caught += 1;
  s.log.push({ species: fish.species, kg: fish.kg, value, minutes: s.minutes, spot: s.spot });
  s.catchCard = { species: fish.species, kg: fish.kg, value, minutes: s.minutes, spot: s.spot, rare };
  s.catchT = 4.2;
  s.mode = 'caught';
  s.hooked = null;
  s.lineTarget = null;
  s.fish = s.fish.filter((f) => f !== fish);
  s.fish.push(spawnFish(s.spot, s.minutes, rng));
  s.drops.push(...makeSplash(430, VIEW.waterY + 2, 1.5));
  s.ripples.push(makeRipple(430, VIEW.waterY + 8, true));
  sfx.splash(true);
  sfx.catchJingle(rare);
  sfx.coin();
}

function snapLine() {
  const fish = s.hooked;
  if (fish) { fish.mood = 'fleeing'; fish.dir = 1; }
  s.hooked = null;
  s.mode = 'idle';
  s.lineTarget = null;
  shout('LINE SNAPPED!', '#ff9a8a', 1.8);
  say('Too much tension. A stronger line would have held it.', 4);
  sfx.snap();
}

function endDayIfNeeded() {
  if (s.minutes >= DAY.endMin && (s.mode === 'idle' || s.mode === 'caught')) {
    s.mode = 'dayend';
    s.catchCard = null;
    s.panel = null;
  }
}

function nextDay() {
  s.minutes = DAY.startMin + 10;
  s.caught = 0;
  s.dayWorth = 0;
  s.log = [];
  s.mode = 'idle';
  s.catchCard = null;
  if (s.baitCount.worm < 5) s.baitCount.worm = 5;
  restock();
  say('A new dawn on the estuary. Same goal: $150 of fish by dusk.', 4.5);
}

function updateFight(dt) {
  const fish = s.hooked;
  if (!fish) return;
  const strength = fish.species.fight * (0.7 + fish.kg / fish.species.kg[1] * 0.7);
  s.surgeT -= dt;
  if (s.surgeT <= 0) {
    s.surge = !s.surge;
    s.surgeT = s.surge ? 0.9 + rng() * 0.9 : 1.5 + rng() * 2.2 / strength;
    if (s.surge) sfx.strain();
  }
  const lineCap = 100 + s.gear.line * 16;
  if (s.holding) {
    const reelSpeed = (10.5 + s.gear.reel * 3.4) / strength;
    s.fightDist -= reelSpeed * dt * (s.surge ? 0.25 : 1);
    s.tension += dt * (s.surge ? 46 : 17) * strength;
    s.reelClickT -= dt;
    if (s.reelClickT <= 0) { s.reelClickT = 0.09; sfx.reelClick(); }
  } else {
    s.tension -= dt * 34;
    s.fightDist += dt * (s.surge ? 6.5 * strength : 1.1);
  }
  if (s.surge) s.tension += dt * 9 * strength;
  s.tension = Math.max(4, s.tension);
  s.fightDist = Math.min(112, s.fightDist);

  // The fish is drawn in toward the jetty as line comes back.
  const fx = 430 + (s.fightDist / 100) * 640;
  fish.dir = fx > fish.x ? -1 : 1;
  fish.x += (fx - fish.x) * Math.min(1, dt * 3.2);
  const depthY = VIEW.waterY + 66 + Math.sin(s.t * 2.1) * 26 + strength * 22;
  fish.y += (depthY - fish.y) * Math.min(1, dt * 2.4);
  fish.phase += dt * (7 + strength * 4);
  fish.tilt = Math.sin(s.t * 3.4) * 0.16;

  // Leapers (and any fish close in) break the surface.
  s.leapT -= dt;
  if (s.leapT <= 0 && (fish.species.leaps || s.fightDist < 34)) {
    s.leapT = 2.6 + rng() * 2.4;
    fish.y = VIEW.waterY - 42;
    fish.tilt = -0.55;
    s.drops.push(...makeSplash(fish.x, VIEW.waterY + 2, 1.35));
    s.ripples.push(makeRipple(fish.x, VIEW.waterY + 8, true));
    sfx.splash(true);
  }
  s.lineTarget = { x: fish.x + fish.dir * fish.species.size * 0.48, y: fish.y - 4 };

  if (s.tension >= lineCap) snapLine();
  else if (s.fightDist <= 0) landFish();
}

function update(dt) {
  s.t += dt;
  if (s.bannerT > 0) { s.bannerT -= dt; if (s.bannerT <= 0) s.banner = ''; }
  if (s.messageT > 0) { s.messageT -= dt; if (s.messageT <= 0) s.message = ''; }
  s.ripples = updateRipples(s.ripples, dt);
  s.drops = updateSplashes(s.drops, dt);
  updateFish(s.fish, dt, s.t, s.bobber);

  if (s.mode === 'charging') {
    s.power += s.powerDir * dt * 0.85;
    if (s.power >= 1) { s.power = 1; s.powerDir = -1; }
    if (s.power <= 0) { s.power = 0; s.powerDir = 1; }
  } else if (s.mode === 'casting') {
    s.castT += dt / 0.85;
    const k = Math.min(1, s.castT);
    const x = s.castFrom.x + (s.castTo.x - s.castFrom.x) * k;
    const y = s.castFrom.y + (s.castTo.y - s.castFrom.y) * k - Math.sin(k * Math.PI) * 190;
    s.lineTarget = { x, y };
    s.bobber = { x, y };
    if (k >= 1) landCast();
  } else if (s.mode === 'waiting') {
    s.waitT += dt;
    s.bobberDip = Math.max(0, s.bobberDip - dt * 26);
    while (s.nibbleAt.length && s.waitT >= s.nibbleAt[0] && s.nibbleAt[0] < s.biteAt) {
      s.nibbleAt.shift();
      s.bobberDip = 11;
      s.ripples.push(makeRipple(s.bobber.x, VIEW.waterY + 6));
      say('…a nibble. Wait for the real bite.', 1.6);
      sfx.nibble();
    }
    if (s.waitT >= s.biteAt) startBite();
  } else if (s.mode === 'bite') {
    s.biteWindow -= dt;
    s.bobberDip = 20 + Math.sin(s.t * 26) * 4;
    if (s.biteWindow <= 0) scareFish('It spat the hook. Strike the moment the bobber dives.');
  } else if (s.mode === 'fighting') {
    updateFight(dt);
  } else if (s.mode === 'caught') {
    s.catchT -= dt;
    if (s.catchT <= 0) { s.mode = 'idle'; s.catchCard = null; endDayIfNeeded(); }
  }
  endDayIfNeeded();

  s.hint = s.panel === 'shop' ? 'Click a row to buy · B or Esc closes the shop · Q cycles bait'
    : s.panel === 'log' ? 'Every fish, weighed and priced · L or Esc closes the log'
    : s.mode === 'idle' ? 'Hold mouse or Space to charge a cast · 1/2/3 change spot · B shop · L log'
    : s.mode === 'charging' ? 'Release to cast — deeper water holds bigger fish'
    : s.mode === 'casting' ? 'Away it goes…'
    : s.mode === 'waiting' ? 'Watch the bobber. Nibbles tease; the dive is the bite'
    : s.mode === 'bite' ? 'NOW! Click or press Space to strike!'
    : s.mode === 'fighting' ? 'Hold to reel · release when it runs · keep tension out of the red'
    : s.mode === 'caught' ? 'Click to cast again · L opens the log'
    : 'Another day, another tide';
}

function press() {
  wakeAudio();
  if (s.panel) return;
  if (s.mode === 'idle') startCharge();
  else if (s.mode === 'bite') hookFish();
  else if (s.mode === 'waiting') scareFish('You lifted too soon and spooked it.');
  else if (s.mode === 'caught') { s.mode = 'idle'; s.catchCard = null; endDayIfNeeded(); }
}

function release() {
  if (s.mode === 'charging' && !s.panel) releaseCast();
}

function runAction(action) {
  wakeAudio();
  if (action.startsWith('spot:')) setSpot(action.slice(5));
  else if (action === 'panel:shop') { s.panel = s.panel === 'shop' ? null : 'shop'; }
  else if (action === 'panel:log') { s.panel = s.panel === 'log' ? null : 'log'; }
  else if (action === 'next-day') nextDay();
  else if (action.startsWith('buy-bait:')) {
    const item = BAITS.find((b) => b.id === action.slice(9));
    if (s.money >= item.cost) {
      s.money -= item.cost;
      s.baitCount[item.id] += item.pack;
      s.baitId = item.id;
      say(`${item.name} on the hook (x${s.baitCount[item.id]}).`);
      sfx.buy();
    } else sfx.denied();
  } else if (action.startsWith('buy-gear:')) {
    const gear = GEAR.find((g) => g.id === action.slice(9));
    const lvl = s.gear[gear.id];
    if (lvl < gear.levels.length - 1 && s.money >= gear.costs[lvl + 1]) {
      s.money -= gear.costs[lvl + 1];
      s.gear[gear.id] += 1;
      say(`${gear.levels[lvl + 1]} — ${gear.blurb}`);
      sfx.buy();
    } else sfx.denied();
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.w,
    y: (event.clientY - rect.top) / rect.height * VIEW.h,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPoint(event);
  s.holding = true;
  if (s.mode !== 'fighting' && s.mode !== 'charging') {
    for (let i = s.buttons.length - 1; i >= 0; i--) {
      const b = s.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        runAction(b.action);
        return;
      }
    }
  }
  press();
});
window.addEventListener('pointerup', () => { s.holding = false; release(); });
canvas.addEventListener('pointerleave', () => { s.holding = false; });

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); s.holding = true; press(); }
  else if (key === '1') setSpot('jetty');
  else if (key === '2') setSpot('mangrove');
  else if (key === '3') setSpot('deep');
  else if (key === 'b') runAction('panel:shop');
  else if (key === 'l') runAction('panel:log');
  else if (key === 'escape') s.panel = null;
  else if (key === 'q') {
    const owned = BAITS.filter((b) => s.baitCount[b.id] > 0);
    if (owned.length) {
      const idx = owned.findIndex((b) => b.id === s.baitId);
      s.baitId = owned[(idx + 1) % owned.length].id;
      say(`${bait().name} on the hook (x${s.baitCount[s.baitId]}).`);
    }
  } else if (key === 'enter' && s.mode === 'dayend') nextDay();
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') { s.holding = false; release(); }
});

// --- Screenshot staging: ?shot=fight|cast|catch|shop freezes a real moment
// of play (same renderer, same state) so the entry's screenshots are honest.
function stageShot(name) {
  const logSeed = [
    ['perch', 1.24, 14, 402], ['snapper', 1.86, 19, 486], ['minnow', 0.22, 2, 548],
    ['trevally', 3.4, 38, 640], ['perch', 0.94, 10, 724], ['catfish', 2.7, 24, 812],
  ];
  s.log = logSeed.map(([id, kg, value, minutes]) =>
    ({ species: speciesById(id), kg, value, minutes, spot: 'jetty' }));
  s.caught = s.log.length;
  s.dayWorth = s.log.reduce((a, e) => a + e.value, 0);
  s.money = 96;
  s.baitId = 'shrimp';
  s.baitCount = { worm: 6, shrimp: 4, lure: 2 };
  s.gear = { rod: 1, reel: 1, line: 0 };

  if (name === 'fight') {
    s.spot = 'deep';
    s.minutes = 17 * 60 + 42;
    s.t = 41.3;
    restock();
    const tarpon = spawnFish('deep', s.minutes, rng, 838);
    tarpon.species = speciesById('tarpon');
    tarpon.kg = 9.6;
    tarpon.mood = 'hooked';
    tarpon.y = VIEW.waterY - 46;
    tarpon.dir = -1;
    tarpon.tilt = -0.52;
    tarpon.phase = 2.1;
    s.fish.push(tarpon);
    s.hooked = tarpon;
    s.mode = 'fighting';
    s.tension = 66;
    s.fightDist = 44;
    s.surge = false;
    s.lineTarget = { x: tarpon.x - 58, y: tarpon.y - 6 };
    s.banner = 'FISH ON!';
    s.bannerColor = '#9fe8b0';
    s.message = 'Silver Tarpon — ease off when it runs!';
    s.ripples.push(makeRipple(838, VIEW.waterY + 8, true), makeRipple(790, VIEW.waterY + 10));
    s.drops.push(...makeSplash(838, VIEW.waterY + 2, 1.2));
    s.hint = 'Hold to reel · release when it runs · keep tension out of the red';
  } else if (name === 'cast') {
    s.spot = 'mangrove';
    s.minutes = 7 * 60 + 20;
    s.t = 18.6;
    restock();
    s.mode = 'casting';
    s.bobber = { x: 782, y: 138 };
    s.lineTarget = s.bobber;
    const snapper = spawnFish('mangrove', s.minutes, rng, 806);
    snapper.species = speciesById('snapper');
    snapper.y = VIEW.waterY + 74;
    snapper.dir = -1;
    snapper.mood = 'curious';
    s.fish.push(snapper);
    s.message = 'First light in the mangroves — something is already watching.';
    s.hint = 'Release to cast — deeper water holds bigger fish';
  } else if (name === 'catch') {
    s.spot = 'jetty';
    s.minutes = 16 * 60 + 5;
    s.t = 27.9;
    restock();
    s.mode = 'caught';
    const snapper = speciesById('snapper');
    s.catchCard = { species: snapper, kg: 2.84, value: 43, minutes: s.minutes, spot: 'jetty', rare: false };
    s.caught += 1;
    s.dayWorth += 43;
    s.money += 43;
    s.log.push({ species: snapper, kg: 2.84, value: 43, minutes: s.minutes, spot: 'jetty' });
    s.hint = 'Click to cast again · L opens the log';
  } else if (name === 'shop') {
    s.spot = 'mangrove';
    s.minutes = 17 * 60 + 5;
    s.t = 33.4;
    restock();
    s.panel = 'shop';
    s.money = 74;
    s.hint = 'Click a row to buy · B or Esc closes the shop · Q cycles bait';
  }
}

restock();
if (shot) {
  stageShot(shot);
  drawScene(ctx, s); // one frozen, honest frame for the camera
} else {
  say('Dawn on the estuary. Hold to charge your first cast.', 5);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawScene(ctx, s);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
