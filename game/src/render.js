// Duskwater renderer: sky, water, the angler, fish and every panel.
// It only reads state; main.js owns the rules. Clickable rects are registered
// into state.buttons each frame so input and drawing can never drift apart.

import { VIEW, DAY, SPOTS, BAITS, GEAR, skyAt, clockText, spotById } from './config.js';

const INK = '#17303a';
const CREAM = '#fdf6e3';
const GOLD = '#f2b33d';
const TEAL = '#14586b';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,42,52,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(253,246,227,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color = CREAM, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function rodTip(s) {
  const hand = { x: 318, y: 252 };
  const lift = s.mode === 'charging' ? -0.55 - s.power * 0.35
    : s.mode === 'fighting' ? -0.72 - s.tension * 0.004
    : s.mode === 'waiting' || s.mode === 'bite' ? -0.42
    : -0.5;
  const len = 235;
  const bend = s.mode === 'fighting' ? s.tension * 0.55 : s.mode === 'charging' ? s.power * 22 : 6;
  return {
    hand,
    mid: { x: hand.x + Math.cos(lift) * len * 0.55, y: hand.y + Math.sin(lift) * len * 0.55 + bend * 0.3 },
    tip: { x: hand.x + Math.cos(lift + 0.16) * len, y: hand.y + Math.sin(lift + 0.16) * len + bend },
  };
}

function drawSky(ctx, s) {
  const sky = skyAt(s.minutes);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.waterY);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.62, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.waterY + 2);

  // Sun with a soft halo; it sinks as the day runs out.
  const sunX = 980;
  const halo = ctx.createRadialGradient(sunX, sky.sunY, 8, sunX, sky.sunY, 210);
  halo.addColorStop(0, 'rgba(255,214,150,0.85)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 220, sky.sunY - 220, 440, 440);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sky.sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds, seeded by index so they never jump between frames.
  ctx.fillStyle = 'rgba(255,250,238,0.75)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + s.t * (4 + i)) % (VIEW.w + 320)) - 160;
    const cy = 52 + (i % 3) * 44 + Math.sin(i * 7.3) * 10;
    const w = 90 + (i % 4) * 34;
    for (const [dx, dy, r] of [[0, 0, 0.32], [-0.34, 6, 0.24], [0.36, 7, 0.26], [0.05, -12, 0.26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * w, cy + dy, w * r, w * r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Birds heading home, more of them near dusk.
  ctx.strokeStyle = 'rgba(23,48,58,0.8)';
  ctx.lineWidth = 2.4;
  const birds = sky.name === 'Dusk' || sky.name === 'Dawn' ? 7 : 3;
  for (let i = 0; i < birds; i++) {
    const bx = ((i * 173 + s.t * 26) % (VIEW.w + 200)) - 100;
    const by = 92 + (i % 4) * 26 + Math.sin(s.t * 2 + i * 2.1) * 5;
    const flap = Math.sin(s.t * 9 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
}

function drawFarBank(ctx, s) {
  // Layered headlands; mangroves crowd in when that spot is chosen.
  ctx.fillStyle = 'rgba(38,74,80,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.waterY);
  for (let x = 0; x <= VIEW.w; x += 80) {
    ctx.lineTo(x, VIEW.waterY - 34 - Math.sin(x * 0.006 + 2) * 26 - (x > 760 ? 22 : 0));
  }
  ctx.lineTo(VIEW.w, VIEW.waterY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1d453f';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.waterY);
  for (let x = 0; x <= VIEW.w; x += 64) {
    const bump = s.spot === 'mangrove' ? 46 + Math.sin(x * 0.05) * 14 : 16 + Math.sin(x * 0.011 + 5) * 12;
    ctx.lineTo(x, VIEW.waterY - bump);
  }
  ctx.lineTo(VIEW.w, VIEW.waterY);
  ctx.closePath();
  ctx.fill();

  if (s.spot === 'mangrove') {
    // Canopy blobs and arching roots on the right bank.
    ctx.fillStyle = '#26594a';
    for (let i = 0; i < 9; i++) {
      const x = 700 + i * 68;
      const y = VIEW.waterY - 74 - Math.sin(i * 2.4) * 20;
      ctx.beginPath();
      ctx.ellipse(x, y, 58, 34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#3a2c20';
    ctx.lineWidth = 7;
    for (let i = 0; i < 7; i++) {
      const x = 730 + i * 82;
      ctx.beginPath();
      ctx.moveTo(x, VIEW.waterY - 58);
      ctx.quadraticCurveTo(x + 16, VIEW.waterY - 8, x + 34, VIEW.waterY + 66);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 30, VIEW.waterY - 52);
      ctx.quadraticCurveTo(x + 12, VIEW.waterY + 4, x - 8, VIEW.waterY + 58);
      ctx.stroke();
    }
  }
  if (s.spot === 'deep') {
    // Channel buoy bobbing far out.
    const bob = Math.sin(s.t * 1.6) * 4;
    ctx.fillStyle = '#c94f38';
    ctx.beginPath();
    ctx.moveTo(1086, VIEW.waterY - 6 + bob);
    ctx.lineTo(1106, VIEW.waterY - 44 + bob);
    ctx.lineTo(1126, VIEW.waterY - 6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.fillRect(1096, VIEW.waterY - 30 + bob, 20, 8);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(1106, VIEW.waterY - 50 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWater(ctx, s) {
  const spot = spotById(s.spot);
  const g = ctx.createLinearGradient(0, VIEW.waterY, 0, VIEW.h);
  g.addColorStop(0, spot.water[0]);
  g.addColorStop(1, spot.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, VIEW.waterY, VIEW.w, VIEW.h - VIEW.waterY);

  // Sun glitter path.
  const sky = skyAt(s.minutes);
  ctx.save();
  ctx.globalAlpha = 0.5 * sky.glow;
  for (let i = 0; i < 46; i++) {
    const y = VIEW.waterY + 8 + i * 8.4;
    const spread = 26 + i * 3.4;
    const x = 980 + Math.sin(i * 12.9898 + Math.floor(s.t * 2.4) * 0.7) * spread;
    const w = 14 + (i % 5) * 9;
    ctx.fillStyle = i % 3 ? '#ffd9a0' : '#fff3d0';
    ctx.fillRect(x - w / 2, y, w, 2.6);
  }
  ctx.restore();

  // Light rays slanting into the depths.
  ctx.save();
  ctx.globalAlpha = 0.07 + 0.05 * sky.glow;
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 5; i++) {
    const x = 520 + i * 150 + Math.sin(s.t * 0.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(x, VIEW.waterY);
    ctx.lineTo(x + 54, VIEW.waterY);
    ctx.lineTo(x - 60, VIEW.h);
    ctx.lineTo(x - 150, VIEW.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Surface sparkle lines.
  ctx.strokeStyle = 'rgba(240,250,246,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 197 + s.t * (10 + (i % 4) * 4)) % (VIEW.w + 120)) - 60;
    const y = VIEW.waterY + 6 + (i % 6) * 13;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26 + (i % 3) * 14, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(253,246,227,0.85)';
  ctx.fillRect(0, VIEW.waterY - 1.5, VIEW.w, 3);
}

function drawRiverbed(ctx, s) {
  // Sand, rocks and weed along the bottom; roots when in the mangroves.
  ctx.fillStyle = s.spot === 'deep' ? '#274b57' : '#3d6a63';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.h);
  for (let x = 0; x <= VIEW.w; x += 80) ctx.lineTo(x, VIEW.h - 26 - Math.sin(x * 0.008 + 1) * 14);
  ctx.lineTo(VIEW.w, VIEW.h);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 14; i++) {
    const x = 360 + i * 68 + Math.sin(i * 9.1) * 16;
    const hgt = 52 + (i % 4) * 26;
    ctx.strokeStyle = i % 2 ? '#2e7d5b' : '#3f9e6e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(x + off, VIEW.h - 18);
      ctx.quadraticCurveTo(
        x + off + Math.sin(s.t * 1.3 + i + off) * 12, VIEW.h - hgt * 0.6,
        x + off + Math.sin(s.t * 1.3 + i * 1.4 + off) * 20, VIEW.h - hgt);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#54686e';
  for (const [x, w, h] of [[470, 92, 34], [760, 130, 44], [1060, 104, 38], [620, 64, 26]]) {
    ctx.beginPath();
    ctx.ellipse(x, VIEW.h - 16, w / 2, h / 2, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253,246,227,0.16)';
    ctx.beginPath();
    ctx.ellipse(x - w * 0.14, VIEW.h - 16 - h * 0.28, w * 0.22, h * 0.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#54686e';
  }
}

export function drawFish(ctx, fish, t, scale = 1, alpha = 1) {
  const sp = fish.species;
  const len = sp.size * scale;
  const hgt = len * 0.42;
  const wag = Math.sin(fish.phase) * 0.22;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir, 1);
  ctx.rotate(Math.sin(fish.phase * 0.5) * 0.05 + (fish.tilt ?? 0));

  // Tail fin, wagging with the swim phase.
  ctx.fillStyle = sp.colors[2];
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.72, -hgt * (0.52 + wag));
  ctx.lineTo(-len * 0.64, 0);
  ctx.lineTo(-len * 0.72, hgt * (0.52 - wag));
  ctx.closePath();
  ctx.fill();

  // Body: a tapered lens shape, belly lighter than the back.
  const body = new Path2D();
  body.moveTo(len * 0.5, 0);
  body.bezierCurveTo(len * 0.28, -hgt * 0.62, -len * 0.2, -hgt * 0.55, -len * 0.46, 0);
  body.bezierCurveTo(-len * 0.2, hgt * 0.55, len * 0.28, hgt * 0.62, len * 0.5, 0);
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, sp.colors[0]);
  grad.addColorStop(0.58, sp.colors[0]);
  grad.addColorStop(1, sp.colors[1]);
  ctx.fillStyle = grad;
  ctx.fill(body);

  ctx.save();
  ctx.clip(body);
  if (sp.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(23,48,58,0.4)';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(len * (0.22 - i * 0.17), 0);
      ctx.rotate(0.32);
      ctx.fillRect(-len * 0.035, -hgt * 0.7, len * 0.07, hgt * 1.4);
      ctx.restore();
    }
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(23,48,58,0.42)';
    for (let i = 0; i < 12; i++) {
      const sx = len * (0.32 - (i % 5) * 0.17);
      const sy = Math.sin(i * 12.3) * hgt * 0.3;
      ctx.beginPath();
      ctx.arc(sx, sy, len * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'shine') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(len * 0.05, -hgt * 0.2, len * 0.34, hgt * 0.14, -0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Scale arcs along the flank.
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(len * (0.18 - i * 0.16), 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();

  // Dorsal and pectoral fins.
  ctx.fillStyle = sp.colors[2];
  ctx.beginPath();
  ctx.moveTo(len * 0.08, -hgt * 0.46);
  ctx.quadraticCurveTo(-len * 0.08, -hgt * 0.92, -len * 0.3, -hgt * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(len * 0.14, hgt * 0.18);
  ctx.rotate(0.7 + Math.sin(fish.phase * 1.4) * 0.3);
  ctx.beginPath();
  ctx.ellipse(0, hgt * 0.2, len * 0.07, hgt * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve, eye, mouth — and catfish whiskers when the species has them.
  ctx.strokeStyle = 'rgba(23,48,58,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, hgt * 0.36, -1.2, 1.2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(len * 0.36, -hgt * 0.12, Math.max(3, len * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(len * 0.375, -hgt * 0.12, Math.max(1.8, len * 0.026), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,58,0.6)';
  ctx.beginPath();
  ctx.arc(len * 0.47, hgt * 0.06, len * 0.045, 0.4, 2.2);
  ctx.stroke();
  if (sp.whiskers) {
    ctx.lineWidth = 2.2;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, hgt * 0.08 * sgn);
      ctx.quadraticCurveTo(len * 0.66, hgt * 0.3 * sgn, len * 0.8, hgt * 0.16 * sgn);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawJettyAndAngler(ctx, s) {
  // Wooden jetty from the left bank, posts down into the water.
  ctx.fillStyle = '#5d4230';
  for (const px of [40, 150, 262, 352]) ctx.fillRect(px, VIEW.waterY - 26, 17, 190);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const px of [40, 150, 262, 352]) ctx.fillRect(px + 11, VIEW.waterY - 26, 6, 190);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#7a5a3e' : '#86664a';
    ctx.fillRect(-6 + i * 58, VIEW.waterY - 44, 54, 17);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, VIEW.waterY - 29, 404, 4);

  // Bucket that fills with the day's catch, tackle box, lantern at dusk.
  ctx.fillStyle = '#37586b';
  ctx.beginPath();
  ctx.moveTo(96, VIEW.waterY - 86);
  ctx.lineTo(146, VIEW.waterY - 86);
  ctx.lineTo(140, VIEW.waterY - 44);
  ctx.lineTo(102, VIEW.waterY - 44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9fc4d4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(121, VIEW.waterY - 86, 24, Math.PI, Math.PI * 2);
  ctx.stroke();
  if (s.caught > 0) {
    ctx.fillStyle = '#b9d6d2';
    for (let i = 0; i < Math.min(3, s.caught); i++) {
      ctx.save();
      ctx.translate(112 + i * 12, VIEW.waterY - 88);
      ctx.rotate(-0.7 + i * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-6, -20);
      ctx.lineTo(7, -18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#8a4a34';
  rr(ctx, 168, VIEW.waterY - 74, 62, 30, 5);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(192, VIEW.waterY - 74, 14, 9);
  const sky = skyAt(s.minutes);
  if (sky.name === 'Dusk' || sky.name === 'Dawn') {
    const lx = 386, ly = VIEW.waterY - 96;
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 90);
    glow.addColorStop(0, 'rgba(255,190,90,0.8)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 92, ly - 92, 184, 184);
    ctx.fillStyle = '#2c2c34';
    ctx.fillRect(lx - 11, ly - 20, 22, 34);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx - 7, ly - 14, 14, 22);
  }

  // The angler: seated, hat on, leaning into the cast or the fight.
  const lean = s.mode === 'charging' ? -s.power * 7
    : s.mode === 'fighting' ? -6 + s.tension * 0.05
    : Math.sin(s.t * 0.9) * 1.6;
  const hip = { x: 268 + lean, y: VIEW.waterY - 52 };
  ctx.strokeStyle = '#33424e';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath(); // front leg, shin dangling
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(hip.x + 44, hip.y + 6);
  ctx.lineTo(hip.x + 46, hip.y + 52);
  ctx.stroke();
  ctx.beginPath(); // back leg
  ctx.moveTo(hip.x - 6, hip.y + 4);
  ctx.lineTo(hip.x + 30, hip.y + 16);
  ctx.lineTo(hip.x + 26, hip.y + 56);
  ctx.stroke();
  ctx.fillStyle = '#26313a';
  ctx.beginPath(); ctx.ellipse(hip.x + 52, hip.y + 56, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hip.x + 32, hip.y + 60, 13, 6, 0, 0, Math.PI * 2); ctx.fill();

  const shoulder = { x: hip.x + 4 + lean, y: hip.y - 66 };
  ctx.strokeStyle = '#2e6f6a'; // jacket
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y - 4);
  ctx.lineTo(shoulder.x, shoulder.y);
  ctx.stroke();
  ctx.strokeStyle = '#f2c14e'; // vest stripe
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(hip.x + 12, hip.y - 14);
  ctx.lineTo(shoulder.x + 12, shoulder.y + 8);
  ctx.stroke();

  const head = { x: shoulder.x + 6, y: shoulder.y - 30 };
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c98f3d'; // wide-brim hat
  ctx.beginPath();
  ctx.ellipse(head.x, head.y - 9, 30, 8, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(head.x - 2, head.y - 15, 17, 11, -0.08, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK; // eye toward the water
  ctx.beginPath();
  ctx.arc(head.x + 10, head.y + 1, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Arms to the rod handle, then the rod itself with its bend.
  const rod = rodTip(s);
  ctx.strokeStyle = '#2e6f6a';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y + 6);
  ctx.quadraticCurveTo(shoulder.x + 34, shoulder.y + 30, rod.hand.x, rod.hand.y);
  ctx.stroke();
  ctx.strokeStyle = '#e8b48c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(rod.hand.x - 6, rod.hand.y + 3);
  ctx.lineTo(rod.hand.x + 8, rod.hand.y - 3);
  ctx.stroke();

  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(rod.hand.x - 26, rod.hand.y + 14);
  ctx.lineTo(rod.hand.x + 14, rod.hand.y - 6);
  ctx.stroke();
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(rod.hand.x, rod.hand.y);
  ctx.quadraticCurveTo(rod.mid.x, rod.mid.y, rod.tip.x, rod.tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c0c8cc'; // reel
  ctx.beginPath();
  ctx.arc(rod.hand.x + 4, rod.hand.y + 15, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  return rod;
}

function drawLineAndBobber(ctx, s, rod) {
  const target = s.lineTarget;
  if (!target) return;
  ctx.strokeStyle = 'rgba(253,246,227,0.92)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(rod.tip.x, rod.tip.y);
  const sag = s.mode === 'fighting' ? 6 : Math.max(14, (target.x - rod.tip.x) * 0.09);
  ctx.quadraticCurveTo((rod.tip.x + target.x) / 2, Math.max(rod.tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();

  if (s.mode === 'waiting' || s.mode === 'bite' || s.mode === 'casting') {
    const dip = s.bobberDip ?? 0;
    const bobY = target.y + dip + Math.sin(s.t * 2.6) * 2;
    ctx.save();
    ctx.translate(target.x, bobY);
    ctx.rotate(Math.sin(s.t * 2.2) * 0.14 + dip * 0.02);
    ctx.fillStyle = '#e2483a';
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.fillRect(-1.6, -24, 3.2, 16);
    ctx.beginPath();
    ctx.arc(0, -26, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEffects(ctx, s) {
  for (const r of s.ripples) {
    ctx.strokeStyle = `rgba(240,250,246,${Math.max(0, r.alpha).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,248,250,0.95)';
  for (const d of s.drops) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bubbles drifting up from the weeds.
  ctx.strokeStyle = 'rgba(220,242,244,0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const x = 420 + ((i * 173) % 800) + Math.sin(s.t * 1.4 + i * 3) * 7;
    const y = VIEW.h - 30 - ((s.t * (16 + (i % 4) * 7) + i * 97) % 300);
    ctx.beginPath();
    ctx.arc(x, y, 2.4 + (i % 3), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function button(ctx, s, x, y, w, h, label, action, active = false, size = 19) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = active ? GOLD : 'rgba(16,42,52,0.88)';
  ctx.fill();
  ctx.strokeStyle = active ? '#a86f14' : 'rgba(253,246,227,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, active ? INK : CREAM, 'center');
  s.buttons.push({ x, y, w, h, action });
}

function drawHud(ctx, s) {
  ctx.fillStyle = 'rgba(13,34,44,0.92)';
  ctx.fillRect(0, 0, VIEW.w, 56);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 56, VIEW.w, 3);
  text(ctx, 'DUSKWATER', 22, 29, 27, GOLD, 'left');
  const sky = skyAt(s.minutes);
  text(ctx, `${clockText(s.minutes)}  ${sky.name}`, 252, 29, 23);
  text(ctx, `$${s.money}`, 452, 29, 25, '#9fe8b0');
  text(ctx, `Caught ${s.caught}`, 560, 29, 23);
  const bait = BAITS.find((b) => b.id === s.baitId);
  text(ctx, `${bait.name} x${s.baitCount[s.baitId]}`, 716, 29, 21, '#bfe3ea');

  // Goal progress: what the day still owes.
  const gx = 632, gy = 66, gw = 356;
  panel(ctx, gx - 10, gy - 6, gw + 20, 40, 'rgba(13,34,44,0.78)');
  text(ctx, `Day goal $${DAY.goal}`, gx, gy + 14, 17, CREAM);
  rr(ctx, gx + 118, gy + 6, gw - 216, 15, 7);
  ctx.fillStyle = 'rgba(253,246,227,0.25)';
  ctx.fill();
  rr(ctx, gx + 118, gy + 6, Math.max(10, (gw - 216) * Math.min(1, s.dayWorth / DAY.goal)), 15, 7);
  ctx.fillStyle = GOLD;
  ctx.fill();
  text(ctx, `$${s.dayWorth} of fish`, gx + gw, gy + 14, 16, GOLD, 'right');

  // Spot tabs and panel buttons.
  SPOTS.forEach((spot, i) => {
    button(ctx, s, 22 + i * 196, 70, 184, 42, `${i + 1}  ${spot.name}`, `spot:${spot.id}`, s.spot === spot.id, 18);
  });
  button(ctx, s, VIEW.w - 252, 70, 112, 42, 'Shop  B', 'panel:shop', s.panel === 'shop', 19);
  button(ctx, s, VIEW.w - 128, 70, 112, 42, 'Log  L', 'panel:log', s.panel === 'log', 19);
}

function drawMeters(ctx, s) {
  if (s.mode === 'charging') {
    const x = 430, y = 470, h = 190;
    panel(ctx, x - 16, y - 44, 118, h + 66, 'rgba(13,34,44,0.85)');
    text(ctx, 'CAST', x + 43, y - 24, 19, GOLD, 'center');
    rr(ctx, x + 26, y, 34, h, 9);
    ctx.fillStyle = 'rgba(253,246,227,0.22)';
    ctx.fill();
    const fillH = h * s.power;
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#57c785');
    grad.addColorStop(0.65, GOLD);
    grad.addColorStop(1, '#e2483a');
    rr(ctx, x + 26, y + h - fillH, 34, Math.max(8, fillH), 9);
    ctx.fillStyle = grad;
    ctx.fill();
    text(ctx, `${Math.round(s.power * 100)}%`, x + 43, y + h + 20, 19, CREAM, 'center');
  }

  if (s.mode === 'fighting') {
    const x = 390, y = VIEW.h - 118, w = 640;
    panel(ctx, x - 22, y - 40, w + 44, 104, 'rgba(13,34,44,0.9)');
    text(ctx, 'TENSION', x, y - 20, 19, GOLD);
    text(ctx, s.surge ? 'IT RUNS — EASE OFF!' : 'hold to reel, ease off in the red',
      x + w, y - 20, 18, s.surge ? '#ff9a8a' : '#bfe3ea', 'right');
    rr(ctx, x, y, w, 24, 12);
    ctx.fillStyle = '#274b57';
    ctx.fill();
    // Green sweet spot, then the danger stretch.
    ctx.fillStyle = '#57c785';
    ctx.fillRect(x + w * 0.3, y + 3, w * 0.42, 18);
    ctx.fillStyle = '#e2483a';
    ctx.fillRect(x + w * 0.84, y + 3, w * 0.14, 18);
    const nx = x + w * Math.min(1, s.tension / 100);
    ctx.fillStyle = CREAM;
    ctx.fillRect(nx - 3, y - 5, 6, 34);
    ctx.beginPath();
    ctx.arc(nx, y + 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(nx, y + 12, 3.4, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'LINE OUT', x, y + 44, 16, '#bfe3ea');
    rr(ctx, x + 92, y + 36, w - 92, 14, 7);
    ctx.fillStyle = 'rgba(253,246,227,0.22)';
    ctx.fill();
    rr(ctx, x + 92, y + 36, Math.max(8, (w - 92) * Math.min(1, s.fightDist / 100)), 14, 7);
    ctx.fillStyle = '#6fc3d8';
    ctx.fill();
    if (s.hooked) {
      text(ctx, `${s.hooked.species.name} on the line`, x + w, y + 44, 18, GOLD, 'right');
    }
  }
}

function drawBannerAndHint(ctx, s) {
  if (s.banner) {
    const scale = 1 + Math.max(0, s.bannerT) * 0.12;
    ctx.save();
    ctx.translate(VIEW.w / 2 + 120, 168);
    ctx.scale(scale, scale);
    ctx.font = "bold 58px Georgia, 'Times New Roman', serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(16,42,52,0.9)';
    ctx.strokeText(s.banner, 0, 0);
    ctx.fillStyle = s.bannerColor ?? GOLD;
    ctx.fillText(s.banner, 0, 0);
    ctx.restore();
  }
  if (s.message) {
    ctx.font = "bold 24px Georgia, serif";
    const w = ctx.measureText(s.message).width + 44;
    panel(ctx, VIEW.w / 2 - w / 2 + 80, 208, w, 44, 'rgba(13,34,44,0.85)');
    text(ctx, s.message, VIEW.w / 2 + 80, 231, 24, CREAM, 'center');
  }
  // Context hint along the bottom, out of the water's way.
  ctx.fillStyle = 'rgba(13,34,44,0.88)';
  ctx.fillRect(0, VIEW.h - 40, VIEW.w, 40);
  text(ctx, s.hint, VIEW.w / 2, VIEW.h - 19, 20, '#d8e8e2', 'center', 'normal');
}

function drawCatchCard(ctx, s) {
  if (!s.catchCard) return;
  const c = s.catchCard;
  const x = 452, y = 150, w = 560, h = 330;
  panel(ctx, x, y, w, h, 'rgba(253,246,227,0.97)');
  text(ctx, c.rare ? 'A RARE CATCH!' : 'CAUGHT!', x + w / 2, y + 40, 34, TEAL, 'center');
  const showFish = { species: c.species, x: x + w / 2, y: y + 138, dir: 1, phase: s.t * 6, tilt: -0.06 };
  drawFish(ctx, showFish, s.t, Math.min(2.6, 300 / c.species.size));
  text(ctx, c.species.name, x + w / 2, y + 222, 36, INK, 'center');
  text(ctx, `${c.kg.toFixed(2)} kg   ·   worth $${c.value}   ·   ${spotById(c.spot).name} at ${clockText(c.minutes)}`,
    x + w / 2, y + 262, 22, '#4a5a60', 'center', 'normal');
  text(ctx, `Day's catch so far: ${s.caught} fish, $${s.dayWorth} — every one in the Log (L)`,
    x + w / 2, y + 296, 19, TEAL, 'center', 'normal');
}

function shopRow(ctx, s, x, y, w, title, detail, right, action, enabled) {
  rr(ctx, x, y, w, 58, 10);
  ctx.fillStyle = enabled ? 'rgba(253,246,227,0.1)' : 'rgba(253,246,227,0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,246,227,0.25)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, title, x + 16, y + 20, 21, enabled ? CREAM : '#8aa4ac');
  text(ctx, detail, x + 16, y + 42, 16, '#a9c6cc', 'left', 'normal');
  text(ctx, right, x + w - 16, y + 29, 20, enabled ? GOLD : '#8aa4ac', 'right');
  if (enabled) s.buttons.push({ x, y, w, h: 58, action });
}

function drawShop(ctx, s) {
  const x = 612, y = 128, w = 612, h = 520;
  panel(ctx, x, y, w, h);
  text(ctx, "Mabel's Tackle Shop", x + 28, y + 38, 32, GOLD);
  text(ctx, `You have $${s.money}`, x + w - 28, y + 38, 24, '#9fe8b0', 'right');
  text(ctx, 'Bait — click to buy a pack, Q cycles what is on the hook', x + 28, y + 72, 17, '#bfe3ea', 'left', 'normal');
  BAITS.forEach((bait, i) => {
    const owned = s.baitCount[bait.id];
    const onHook = s.baitId === bait.id;
    shopRow(ctx, s, x + 24, y + 90 + i * 66, w - 48,
      `${bait.name}${onHook ? '  (on the hook)' : ''}   x${owned}`,
      bait.blurb,
      bait.cost === 0 ? 'free pack' : `$${bait.cost} / ${bait.pack}`,
      `buy-bait:${bait.id}`, s.money >= bait.cost);
  });
  text(ctx, 'Gear — permanent upgrades for the rest of the season', x + 28, y + 306, 17, '#bfe3ea', 'left', 'normal');
  GEAR.forEach((gear, i) => {
    const lvl = s.gear[gear.id];
    const maxed = lvl >= gear.levels.length - 1;
    shopRow(ctx, s, x + 24, y + 324 + i * 66, w - 48,
      `${gear.name}: ${gear.levels[lvl]}`,
      maxed ? gear.blurb : `Next: ${gear.levels[lvl + 1]} — ${gear.blurb}`,
      maxed ? 'BEST' : `$${gear.costs[lvl + 1]}`,
      `buy-gear:${gear.id}`, !maxed && s.money >= gear.costs[lvl + 1]);
  });
}

function drawLog(ctx, s) {
  const x = 612, y = 128, w = 612, h = 520;
  panel(ctx, x, y, w, h);
  text(ctx, "Today's Catch Log", x + 28, y + 38, 32, GOLD);
  text(ctx, clockText(s.minutes), x + w - 28, y + 38, 24, '#bfe3ea', 'right');
  if (!s.log.length) {
    text(ctx, 'Nothing yet. The estuary is patient; be patient back.', x + 28, y + 96, 20, CREAM, 'left', 'normal');
  }
  const rows = s.log.slice(-7).reverse();
  rows.forEach((entry, i) => {
    const ry = y + 84 + i * 46;
    rr(ctx, x + 24, ry, w - 48, 40, 9);
    ctx.fillStyle = i === 0 ? 'rgba(242,179,61,0.18)' : 'rgba(253,246,227,0.07)';
    ctx.fill();
    const mini = { species: entry.species, x: x + 84, y: ry + 20, dir: 1, phase: i * 1.7, tilt: 0 };
    drawFish(ctx, mini, s.t, Math.min(0.85, 74 / entry.species.size));
    text(ctx, entry.species.name, x + 140, ry + 20, 21);
    text(ctx, `${entry.kg.toFixed(2)} kg`, x + 392, ry + 20, 20, '#bfe3ea');
    text(ctx, clockText(entry.minutes), x + 486, ry + 20, 19, '#a9c6cc');
    text(ctx, `$${entry.value}`, x + w - 40, ry + 20, 22, GOLD, 'right');
  });
  const best = s.log.reduce((a, e) => (e.value > (a?.value ?? -1) ? e : a), null);
  const ly = y + h - 96;
  ctx.strokeStyle = 'rgba(253,246,227,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 28, ly - 18);
  ctx.lineTo(x + w - 28, ly - 18);
  ctx.stroke();
  text(ctx, `Fish caught: ${s.caught}`, x + 28, ly + 8, 22);
  text(ctx, `Day's worth: $${s.dayWorth}  /  goal $${DAY.goal}`, x + 28, ly + 42, 22, GOLD);
  if (best) {
    text(ctx, `Best: ${best.species.name}, ${best.kg.toFixed(2)} kg ($${best.value})`,
      x + w - 28, ly + 8, 20, '#9fe8b0', 'right');
  }
  text(ctx, s.dayWorth >= DAY.goal ? 'Goal met — Mabel owes you a pie.' : 'Sell nothing back; every fish counts at dusk.',
    x + w - 28, ly + 42, 18, '#bfe3ea', 'right', 'normal');
}

function drawDayEnd(ctx, s) {
  const x = 362, y = 140, w = 700, h = 400;
  panel(ctx, x, y, w, h, 'rgba(253,246,227,0.97)');
  text(ctx, 'Dusk. The day is done.', x + w / 2, y + 52, 38, TEAL, 'center');
  text(ctx, `You caught ${s.caught} fish worth $${s.dayWorth}.`, x + w / 2, y + 108, 27, INK, 'center');
  const best = s.log.reduce((a, e) => (e.value > (a?.value ?? -1) ? e : a), null);
  if (best) {
    const showFish = { species: best.species, x: x + w / 2, y: y + 196, dir: 1, phase: s.t * 5, tilt: 0 };
    drawFish(ctx, showFish, s.t, Math.min(2.2, 260 / best.species.size));
    text(ctx, `Best of the day: ${best.species.name}, ${best.kg.toFixed(2)} kg ($${best.value})`,
      x + w / 2, y + 272, 24, INK, 'center');
  }
  text(ctx, s.dayWorth >= DAY.goal
    ? `Goal of $${DAY.goal} beaten. The estuary respects you.`
    : `Short of the $${DAY.goal} goal — better bait, deeper water, dusk tarpon.`,
    x + w / 2, y + 318, 22, '#4a5a60', 'center', 'normal');
  button(ctx, s, x + w / 2 - 150, y + 338, 300, 48, 'Fish another day', 'next-day', true, 22);
}

export function drawScene(ctx, s) {
  s.buttons = [];
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawSky(ctx, s);
  drawFarBank(ctx, s);
  drawWater(ctx, s);
  drawRiverbed(ctx, s);
  for (const fish of s.fish) {
    if (fish.mood !== 'hooked') drawFish(ctx, fish, s.t, 1, 0.92);
  }
  const rod = drawJettyAndAngler(ctx, s);
  if (s.hooked) drawFish(ctx, s.hooked, s.t, 1.06, 1);
  drawLineAndBobber(ctx, s, rod);
  drawEffects(ctx, s);
  drawHud(ctx, s);
  drawMeters(ctx, s);
  drawBannerAndHint(ctx, s);
  drawCatchCard(ctx, s);
  if (s.panel === 'shop') drawShop(ctx, s);
  if (s.panel === 'log') drawLog(ctx, s);
  if (s.mode === 'dayend') drawDayEnd(ctx, s);
}
