// Full-screen pictures: the menu poster (the engine seen from low beside the track), the terminus at dawn and the
// platform in the fog. Static parts are painted once; steam and fog drift on top.
import { BAGGAGE } from '../core/types';
import { addGrain, canvasOf, disc, line, P, path, poly, wash } from './palette';

type G = CanvasRenderingContext2D;
export type PosterKind = 'menu' | 'dawn' | 'fog';

export interface Poster {
  layer: HTMLCanvasElement;
  draw(g: G, t: number): void;
}

/** Where the engine's chimney is, for the steam. */
interface Chimney { x: number; y: number; s: number }

function stars(g: G, w: number, h: number, n: number): void {
  let s = 41 + BAGGAGE;
  const r = (): number => (s = (Math.imul(s, 48271) + 11) >>> 0) / 4294967296;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = 1 + r() * 2.4;
    if (i % 7 === 0) poly(g, [x, y - a * 2.6, x + a * 0.6, y, x, y + a * 2.6, x - a * 0.6, y], '#f3e6ccd0');
    else disc(g, x, y, a * 0.6, '#f3e6cc99');
  }
}

function moon(g: G, x: number, y: number, r: number): void {
  for (let i = 3; i >= 1; i--) disc(g, x, y, r * (1 + i * 0.34), `rgba(244,213,142,${0.055})`);
  disc(g, x, y, r, wash(g, x - r, y - r, x + r, y + r, '#fbefd0', P.gold));
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
  disc(g, x + r * 0.55, y + r * 0.2, r * 0.95, '#c9973f3a');
  g.restore();
}

/**
 * The engine, in its own 600 x 420 box: the near front face at (430, 235), the body running back to a vanishing
 * point far left.
 */
function engine(g: G): Chimney {
  const vx = -260, vy = 268;
  /** A point at depth u: u = 1 is the front face. */
  const at = (x: number, y: number, u: number): [number, number] => [vx + (x - vx) * u, vy + (y - vy) * u];
  const quad = (x1: number, y1: number, y2: number, u1: number, u2: number, fill: string | CanvasGradient): void => {
    const a = at(x1, y1, u1), b = at(x1, y1, u2), c = at(x1, y2, u2), d = at(x1, y2, u1);
    poly(g, [...a, ...b, ...c, ...d], fill);
  };
  const fx = 440, cy = 226, R = 104;

  // Cab and tender, farthest.
  quad(fx, cy - R - 4, cy + 96, 0.2, 0.5, P.navy);
  quad(fx, cy - R - 16, cy - R - 2, 0.3, 0.52, P.burgundy);
  for (let i = 0; i < 3; i++) quad(fx, cy - 62, cy - 14, 0.34 + i * 0.055, 0.375 + i * 0.055, P.amber);
  // Boiler: a cone towards the vanishing point, lit from above.
  quad(fx, cy - R + 6, cy + R - 34, 0.45, 1, wash(g, 0, cy - R, 0, cy + R - 30, '#47658c', P.navy));
  quad(fx, cy - R + 14, cy - R + 36, 0.5, 1, '#f3e6cc33');
  for (const u of [0.55, 0.68, 0.83, 0.965]) quad(fx, cy - R + 4, cy + R - 34, u, u + 0.014, P.brass);
  // Handrail and running board.
  quad(fx + 2, cy - 6, cy + 1, 0.48, 0.99, P.gold);
  quad(fx + 4, cy + R - 40, cy + R - 20, 0.2, 1.02, P.burgundy);
  quad(fx + 4, cy + R - 22, cy + R - 16, 0.2, 1.02, P.brass);
  quad(fx - 6, cy + R - 16, cy + R + 26, 0.25, 0.98, '#141b2c');
  // Dome and chimney.
  for (const [u, rr] of [[0.66, 34], [0.54, 30]] as const) {
    const [x, y] = at(fx, cy - R + 8, u);
    g.beginPath(); g.ellipse(x, y, rr * u * 1.15, rr * u, 0, Math.PI, 0); g.fillStyle = P.brass; g.fill();
    g.beginPath(); g.ellipse(x - rr * u * 0.35, y - rr * u * 0.35, rr * u * 0.22, rr * u * 0.42, 0.5, 0, Math.PI * 2); g.fillStyle = '#fff3'; g.fill();
  }
  const [cx, top] = at(fx, cy - R + 8, 0.9);
  poly(g, [cx - 22, top + 6, cx - 16, top - 44, cx + 16, top - 44, cx + 22, top + 6], '#1b2438');
  poly(g, [cx - 25, top - 44, cx - 28, top - 58, cx + 28, top - 58, cx + 25, top - 44], P.brass);
  poly(g, [cx + 6, top + 6, cx + 4, top - 44, cx + 16, top - 44, cx + 22, top + 6], '#0000004d');

  // Wheels, far to near.
  const wheel = (u: number, r: number): [number, number] => {
    const [x, y] = at(fx - 14, cy + R - 6 + (64 - r), u);
    const rx = r * u * 0.82, ry = r * u;
    const oval = (k: number, fill: string): void => { g.beginPath(); g.ellipse(x, y, rx * k, ry * k, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    oval(1, P.ink); oval(0.86, P.burgundy); oval(0.72, '#171523');
    g.strokeStyle = P.red; g.lineWidth = Math.max(1.5, 6 * u);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + u * 3;
      g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rx * 0.74, y + Math.sin(a) * ry * 0.74);
    }
    g.stroke();
    oval(0.2, P.brass);
    return [x, y + ry * 0.34];
  };
  wheel(0.36, 44); wheel(0.45, 46);
  const a = wheel(0.57, 66), b = wheel(0.72, 66), c = wheel(0.9, 66);
  line(g, `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}`, P.cream, 9);
  line(g, `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}`, P.brass, 4);
  for (const p of [a, b, c]) disc(g, p[0], p[1], 6, P.gold);

  // The front face.
  disc(g, fx, cy, R + 8, P.ink);
  disc(g, fx, cy, R, P.brass);
  disc(g, fx, cy, R - 9, wash(g, fx - R, cy - R, fx + R, cy + R, '#3a557c', '#0e1626'));
  disc(g, fx, cy, R - 30, P.ink);
  disc(g, fx, cy, R - 36, wash(g, fx - 60, cy - 60, fx + 60, cy + 60, P.red, P.wine));
  for (let i = 0; i < 16; i++) {
    const q = i * Math.PI / 8;
    disc(g, fx + Math.cos(q) * (R - 19), cy + Math.sin(q) * (R - 19), 3.4, P.gold);
  }
  line(g, `M${fx - 58} ${cy}H${fx + 58}`, P.brass, 7);
  disc(g, fx, cy, 17, P.brass); disc(g, fx, cy, 9, P.gold);
  disc(g, fx - 4, cy - 4, 3, '#fff8');
  // Number plate.
  poly(g, [fx - 30, cy + 22, fx + 30, cy + 22, fx + 30, cy + 48, fx - 30, cy + 48], P.cream);
  line(g, `M${fx - 16} ${cy + 29}Q${fx - 6} ${cy + 26} ${fx - 6} ${cy + 32}L${fx - 16} ${cy + 42}H${fx - 5}M${fx + 6} ${cy + 28}H${fx + 17}L${fx + 11} ${cy + 34}Q${fx + 20} ${cy + 35} ${fx + 15} ${cy + 41}L${fx + 6} ${cy + 40}`, P.burgundy, 3.5);
  // Headlamp.
  const hy = cy - R - 4;
  poly(g, [fx - 6, hy, fx + 190, hy - 46, fx + 190, hy + 62], wash(g, fx, hy, fx + 190, hy, '#f4d58e77', '#f4d58e00'));
  poly(g, [fx - 22, hy + 18, fx - 22, hy - 16, fx + 8, hy - 16, fx + 8, hy + 18], P.ink);
  disc(g, fx + 6, hy + 1, 16, P.brass); disc(g, fx + 8, hy + 1, 11, P.amber);
  // Buffer beam and guard.
  poly(g, [fx - 112, cy + R - 16, fx + 112, cy + R - 16, fx + 112, cy + R + 14, fx - 112, cy + R + 14], P.burgundy);
  poly(g, [fx - 112, cy + R - 16, fx + 112, cy + R - 16, fx + 112, cy + R - 9, fx - 112, cy + R - 9], P.red);
  for (const x of [fx - 88, fx + 88]) { disc(g, x, cy + R, 19, P.ink); disc(g, x, cy + R, 13, P.brass); disc(g, x - 4, cy + R - 4, 4, '#fff6'); }
  poly(g, [fx - 100, cy + R + 16, fx + 100, cy + R + 16, fx + 130, cy + R + 82, fx - 130, cy + R + 82], P.ink);
  for (let i = -4; i <= 4; i++) line(g, `M${fx + i * 22} ${cy + R + 20}L${fx + i * 29} ${cy + R + 80}`, P.brass, 5);
  return { x: cx, y: top - 60, s: 1 };
}

function hills(g: G, w: number, base: number, amp: number, color: string, seed: number, side: string): void {
  let s = seed;
  const r = (): number => (s = (Math.imul(s, 48271) + 7) >>> 0) / 4294967296;
  let x = -20, prev = base - amp * r();
  while (x < w + 20) {
    const step = 60 + r() * 90, peak = base - amp * (0.35 + r() * 0.65), px = x + step * 0.5, end = base - amp * r() * 0.35;
    poly(g, [x, prev, px, peak, x + step, end, x + step, base + 260, x, base + 260], color);
    poly(g, [px, peak, x + step, end, x + step, base + 260, px + step * 0.18, base + 260], side);
    x += step;
    prev = end;
  }
}

export function makePoster(kind: PosterKind, w: number, h: number, dpr: number): Poster {
  const [layer, g] = canvasOf(w * dpr, h * dpr);
  g.scale(dpr, dpr);
  const wide = w > h;
  const horizon = h * (wide ? 0.66 : kind !== 'menu' ? 0.19 : h < w * 1.85 ? 0.59 : 0.535);
  let chimney: Chimney = { x: 0, y: 0, s: 1 };

  if (kind === 'menu') {
    const sky = g.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, P.navy); sky.addColorStop(0.55, P.midnight); sky.addColorStop(0.86, '#57668a'); sky.addColorStop(1, P.blush);
    g.fillStyle = sky; g.fillRect(0, 0, w, horizon);
    stars(g, w, horizon * 0.7, Math.round(w * horizon / 3400));
    const u = Math.min(w, h);
    moon(g, wide ? w * 0.15 : w * 0.17, wide ? h * 0.22 : h * 0.325, u * (wide ? 0.11 : 0.085));
    hills(g, w, horizon, h * 0.11, '#2c3f66', 5, '#23345799');
    hills(g, w, horizon + 4, h * 0.055, '#172743', 19, '#10203888');
    // Ground.
    g.fillStyle = wash(g, 0, horizon, 0, h, '#22304a', '#0f1a2e'); g.fillRect(0, horizon, w, h - horizon);

    // The engine's place: its box is 600 x 420 with the wheels near the bottom.
    const s = wide ? Math.min(w * 0.6 / 560, h * 0.82 / 400) : w / 455;
    const ex = wide ? -w * 0.03 : w - 560 * s + 6;
    const ey = horizon - 268 * s;
    const vx = ex - 260 * s, vy = horizon;
    const toNear = (x: number, y: number): string => {
      const px = ex + x * s, py = ey + y * s;
      return `L${vx + (px - vx) * 4} ${vy + (py - vy) * 4}`;
    };
    // Telegraph wires and rails share the vanishing point: every line leads to the engine.
    for (const y of [-40, 20, 66]) line(g, `M${vx} ${vy}${toNear(600, y)}`, '#f3e6cc55', 1.2);
    for (const x of [200, 330, 440]) {
      const px = vx + (ex + x * s - vx), top = vy + (ey - 60 * s - vy) * (x / 440);
      line(g, `M${px - 200 * s} ${vy}V${Math.max(0, top)}`, '#10203888', 3 * x / 440);
    }
    poly(g, [vx, vy, ...at(330, 372), ...at(600, 372)], '#3a3040');
    function at(x: number, y: number): [number, number] {
      const px = ex + x * s, py = ey + y * s;
      return [vx + (px - vx) * 4, vy + (py - vy) * 4];
    }
    for (let i = 1; i < 34; i++) {
      const k = 0.06 * i + 0.012 * i * i * 0.2;
      const p1: [number, number] = [vx + (ex + 300 * s - vx) * k, vy + (ey + 402 * s - vy) * k];
      const p2: [number, number] = [vx + (ex + 600 * s - vx) * k, vy + (ey + 402 * s - vy) * k];
      if (p1[1] > h + 20) break;
      line(g, `M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}`, P.umber, Math.max(1, 9 * s * k));
    }
    for (const x of [344, 536]) {
      line(g, `M${vx} ${vy}${toNear(x, 396)}`, P.blush, 5 * s);
      line(g, `M${vx} ${vy}${toNear(x + 7, 397)}`, '#f3e6ccaa', 1.6 * s);
    }
    // Long shadow under the engine.
    poly(g, [vx, vy, ex + 600 * s, ey + 414 * s, ex + 300 * s, ey + 414 * s], '#0a0f1c77');
    g.save();
    g.translate(ex, ey);
    g.scale(s, s);
    const c = engine(g);
    g.restore();
    chimney = { x: ex + c.x * s, y: ey + c.y * s, s };
    // A burgundy diagonal for the foot of the poster.
    if (!wide) {
      poly(g, [0, h * 0.9, w, h * 0.8, w, h, 0, h], P.burgundy);
      poly(g, [0, h * 0.9, w, h * 0.8, w, h * 0.8 + 5, 0, h * 0.9 + 5], P.brass);
      poly(g, [0, h * 0.9 + 12, w, h * 0.8 + 12, w, h * 0.8 + 15, 0, h * 0.9 + 15], '#f3e6cc88');
    }
  } else if (kind === 'dawn') {
    g.fillStyle = wash(g, 0, 0, 0, horizon, P.dusk, P.blush); g.fillRect(0, 0, w, h);
    // On a wide screen the card stands to the right: the picture keeps to the left.
    const sx = w * (wide ? 0.3 : 0.5), sy = horizon;
    for (let i = 0; i < 15; i++) {
      const a = Math.PI + (i + 0.2) * Math.PI / 15, b = a + Math.PI / 32;
      poly(g, [sx, sy, sx + Math.cos(a) * h, sy + Math.sin(a) * h, sx + Math.cos(b) * h, sy + Math.sin(b) * h], '#f4d58e44');
    }
    for (let i = 4; i >= 1; i--) disc(g, sx, sy, w * 0.13 * i * 0.55 + w * 0.12, '#f4d58e1c');
    disc(g, sx, sy, Math.min(w, h) * 0.2, wash(g, sx, sy - w * 0.2, sx, sy, P.cream, P.gold));
    hills(g, w, horizon, h * 0.09, P.moss, 9, '#3d564b');
    hills(g, w, horizon + 8, h * 0.045, '#35483f', 31, '#2b3b34');
    g.fillStyle = wash(g, 0, horizon + 4, 0, h, '#5a3a3a', P.umber); g.fillRect(0, horizon + 6, w, h - horizon - 6);
    for (const x of [-0.5, 0.18, 0.82, 1.5]) line(g, `M${sx} ${horizon + 6}L${w * x} ${h}`, P.blush, 3);
    // The night train draws into the terminus.
    const k = Math.min(w / 400, 1.5), ty = horizon + 22 * k;
    const ex = wide ? w * 0.4 : w * 0.02 + 310 * k;
    line(g, `M0 ${ty + 6 * k}H${w}`, P.brass, 2);
    for (let x = ex - 62 * k; x > -62 * k; x -= 62 * k) {
      path(g, `M${x} ${ty}V${ty - 24 * k}Q${x} ${ty - 29 * k} ${x + 7 * k} ${ty - 29 * k}H${x + 52 * k}Q${x + 59 * k} ${ty - 29 * k} ${x + 59 * k} ${ty - 24 * k}V${ty}Z`, P.midnight);
      g.fillStyle = P.burgundy; g.fillRect(x, ty - 8 * k, 59 * k, 5 * k);
      g.fillStyle = P.brass; g.fillRect(x + 2 * k, ty - 31 * k, 55 * k, 2.5 * k);
      for (let j = 0; j < 4; j++) { g.fillStyle = P.amber; g.fillRect(x + (7 + j * 12.5) * k, ty - 23 * k, 8 * k, 10 * k); }
      for (const d of [10, 21, 40, 51]) { disc(g, x + d * k, ty + k, 5 * k, P.ink); disc(g, x + d * k, ty + k, 1.8 * k, P.brass); }
    }
    path(g, `M${ex} ${ty}V${ty - 27 * k}H${ex + 16 * k}V${ty - 21 * k}H${ex + 46 * k}Q${ex + 60 * k} ${ty - 19 * k} ${ex + 60 * k} ${ty - 6 * k}L${ex + 70 * k} ${ty + 3 * k}H${ex}Z`, P.ink);
    g.fillStyle = P.amber; g.fillRect(ex + 4 * k, ty - 23 * k, 8 * k, 9 * k);
    g.fillStyle = P.brass; for (const d of [28, 44]) g.fillRect(ex + d * k, ty - 21 * k, 3 * k, 16 * k);
    poly(g, [ex + 48 * k, ty - 20 * k, ex + 46 * k, ty - 34 * k, ex + 57 * k, ty - 34 * k, ex + 55 * k, ty - 20 * k], P.burgundy);
    for (const d of [10, 28, 46]) { disc(g, ex + d * k, ty, 7 * k, P.burgundy); disc(g, ex + d * k, ty, 2.5 * k, P.gold); }
    for (let i = 5; i >= 0; i--) {
      const x = ex + (50 - i * 17) * k, y = ty - (40 + i * 3.5) * k, r = (5 + i * 2.2) * k;
      disc(g, x, y + r * 0.12, r, P.blush); disc(g, x - r * 0.1, y - r * 0.1, r * 0.85, P.cream);
    }
    // An iron arch over the platform.
    g.strokeStyle = P.ink; g.lineWidth = Math.min(14, Math.max(6, w * 0.022));
    g.beginPath(); g.arc(sx, horizon + h * 0.12, Math.max(w * 0.56, h * 0.42), Math.PI, 0); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(sx, horizon + h * 0.12, Math.max(w * 0.56, h * 0.42) - 16, Math.PI, 0); g.stroke();
  } else {
    g.fillStyle = wash(g, 0, 0, 0, h, P.navy, '#66728c'); g.fillRect(0, 0, w, h);
    moon(g, w * 0.78, h * 0.18, Math.min(w, h) * 0.08);
    hills(g, w, horizon, h * 0.08, '#2a3b5e', 13, '#223254');
    g.fillStyle = wash(g, 0, horizon, 0, h, '#4a5570', '#202a40'); g.fillRect(0, horizon, w, h - horizon);
    const cx = w * (wide ? 0.3 : 0.5);
    for (const x of [0.02, 0.3, 0.7, 0.98]) line(g, `M${cx} ${horizon}L${cx + w * (x * 2 - 1)} ${h}`, '#f3e6cc33', 2);
    // Lamps along the platform, shrinking with distance.
    for (const [x, k] of [[0.1, 1], [0.27, 0.62], [0.38, 0.4], [0.9, 1], [0.73, 0.62], [0.62, 0.4]] as const) {
      const lx = cx + w * (x - 0.5) * (wide ? 0.6 : 1), top = horizon - h * 0.2 * k, base = horizon + h * 0.24 * k;
      line(g, `M${lx} ${base}V${top}`, P.ink, 7 * k);
      for (const r of [44, 26]) disc(g, lx, top, r * k, '#f4d58e22');
      poly(g, [lx - 9 * k, top, lx, top - 14 * k, lx + 9 * k, top, lx + 6 * k, top + 15 * k, lx - 6 * k, top + 15 * k], P.amber);
      line(g, `M${lx - 11 * k} ${top - 1}L${lx} ${top - 16 * k}L${lx + 11 * k} ${top - 1}`, P.ink, 3 * k);
    }
  }
  addGrain(g, layer.width, layer.height);

  /** Solid rounded puffs that swell and trail back from the chimney, as posters draw steam. */
  const [cloud, cg] = canvasOf(w * dpr, h * dpr);
  cg.scale(dpr, dpr);
  const steam = (ctx: G, t: number): void => {
    const s = chimney.s;
    cg.clearRect(0, 0, w, h);
    // Shade first, then light, so that the puffs merge into one body.
    for (const pass of [0, 1]) {
      for (let i = 23; i >= 0; i--) {
        const age = (t * 0.06 + i / 24) % 1;
        const x = chimney.x - age * 500 * s - age * age * 80 * s;
        const y = chimney.y - Math.sqrt(age) * 34 * s + ((i * 7) % 5 - 2) * 9 * s * age;
        const r = (15 + age * 34 + ((i * 11) % 7) * 3.2 * age) * s * Math.min(1, (1 - age) * 4);
        if (r <= 0.5) continue;
        if (pass === 0) disc(cg, x, y + r * 0.1, r, P.blush);
        else disc(cg, x - r * 0.1, y - r * 0.12, r * 0.86, P.cream);
      }
    }
    ctx.globalAlpha = 0.92;
    ctx.drawImage(cloud, 0, 0, w, h);
    ctx.globalAlpha = 1;
  };
  // A soft fog bank, painted once and drifted.
  const [bank, bg] = canvasOf(256, 96);
  if (kind === 'fog') {
    for (const [x, y, r] of [[70, 52, 44], [128, 44, 42], [182, 56, 40], [104, 60, 36], [152, 62, 34]] as const) {
      const grad = bg.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(214,214,220,.5)'); grad.addColorStop(1, 'rgba(214,214,220,0)');
      bg.fillStyle = grad; bg.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  let born = -1;
  return {
    layer,
    draw(ctx, t) {
      ctx.drawImage(layer, 0, 0, w, h);
      if (born < 0) born = t;
      if (kind === 'menu') steam(ctx, t);
      else if (kind === 'fog') {
        // The thief walks away down the platform and is swallowed.
        const k = Math.min(1, (t - born) / 7);
        const size = h * (0.3 - 0.19 * k);
        const x = w * ((w > h ? 0.3 : 0.5) + 0.02 * k), y = horizon + h * (0.2 - 0.17 * k);
        ctx.save();
        ctx.translate(x, y + Math.sin(t * 7) * size * 0.012 * (1 - k));
        ctx.scale(size / 200, size / 200);
        ctx.globalAlpha = 1 - 0.85 * k;
        path(ctx, 'M-34 0L-24 -108Q-30 -128 -14 -140Q-30 -146 -34 -154L-18 -158Q-16 -186 0 -186S16 -186 18 -158L34 -154Q30 -146 14 -140Q30 -128 24 -108L34 0H14L4 -60L-12 0Z', '#141826');
        poly(ctx, [26, -76, 56, -80, 58, -42, 28, -38], '#141826');
        ctx.restore();
        for (let i = 0; i < 7; i++) {
          const fw = w * (0.8 + (i % 3) * 0.25);
          const fx = ((i * 0.37 * w + t * (6 + i * 3)) % (w + fw)) - fw;
          ctx.globalAlpha = i < 3 ? 0.5 + 0.4 * k : 0.55;
          ctx.drawImage(bank, fx, horizon - h * 0.1 + i * h * 0.055, fw, h * 0.2);
        }
        ctx.globalAlpha = 1;
      } else {
        for (let i = 0; i < 5; i++) {
          const x = w * (0.18 + i * 0.16) + Math.sin(t * 0.3 + i) * 14, y = h * (0.04 + (i % 2) * 0.025) + Math.cos(t * 0.5 + i * 2) * 8;
          const flap = Math.sin(t * 6 + i * 1.7) * 5;
          line(ctx, `M${x - 11} ${y - flap}Q${x - 4} ${y - 5} ${x} ${y}Q${x + 4} ${y - 5} ${x + 11} ${y - flap}`, P.ink, 2);
        }
      }
    },
  };
}
