// A carriage seen from the corridor side: lamplit panelling, the night sliding past the windows, and furniture in
// front of whoever sits there. Wall and furniture are painted once per size; only the view outside moves.
import { BAGGAGE, BLUE, DINING, GREEN, SALON, type Look } from '../core/types';
import { addGrain, canvasOf, disc, line, P, path, poly, wash } from './palette';
import { bust, type Mood } from './portrait';

type G = CanvasRenderingContext2D;

export interface Rect { x: number; y: number; w: number; h: number }

export interface Seats {
  /** Where each bust is drawn and tapped, in CSS pixels of the stage. */
  rects: Rect[];
  /** The top edge of the furniture. */
  table: number;
}

/** Places for `n` passengers side by side in a stage of w x h. */
export function seats(n: number, w: number, h: number): Seats {
  const table = Math.round(h * 0.76);
  const cols = Math.max(2, n);
  const span = Math.min(w - 8, cols * Math.min(290, h * 0.64));
  const cell = span / cols;
  const bw = Math.min(cell * 1.04, h * 0.48, 270);
  const left = (w - cell * n) / 2;
  return {
    table,
    rects: Array.from({ length: n }, (_, i) => ({ x: left + cell * i + (cell - bw) / 2, y: table - bw * 1.2 + bw * 0.1, w: bw, h: bw * 1.2 })),
  };
}

export interface Sitter { look: Look; mood: Mood }

interface Style { wall: string; wall2: string; wood: string; wood2: string; velvet: string; velvet2: string }
const STYLES: Record<number, Style> = {
  [BAGGAGE]: { wall: '#b9855a', wall2: '#96633f', wood: P.wood, wood2: P.umber, velvet: '#6d5a3a', velvet2: '#4f3f28' },
  [GREEN]: { wall: '#e4e0c2', wall2: '#c3cbae', wood: '#7a4a2e', wood2: '#54301f', velvet: P.moss, velvet2: '#364c41' },
  [BLUE]: { wall: '#e6dccb', wall2: '#bcc2cc', wood: '#70452f', wood2: '#4b2c20', velvet: P.dusk, velvet2: P.midnight },
  [SALON]: { wall: P.cream, wall2: '#e8c9a4', wood: P.wood, wood2: P.umber, velvet: P.burgundy, velvet2: P.wine },
  [DINING]: { wall: '#f4e3c4', wall2: '#e2b595', wood: '#93522e', wood2: '#61321f', velvet: P.red, velvet2: P.burgundy },
};

export interface Carriage {
  draw(g: G, t: number, sitters: readonly Sitter[], dpr: number): void;
}

/** The land outside: a strip twice as wide as the stage, repeating. */
function strip(w: number, h: number, dpr: number, layer: 0 | 1 | 2): HTMLCanvasElement {
  const [c, g] = canvasOf(w * dpr, h * dpr);
  g.scale(dpr, dpr);
  let s = 17 + layer * 101;
  const r = (): number => (s = (Math.imul(s, 48271) + 7) >>> 0) / 4294967296;
  if (layer === 0) {
    // Distant mountains; the ends meet.
    const n = 8, step = w / n;
    const ys = Array.from({ length: n }, () => h * (0.42 + r() * 0.2));
    for (let i = 0; i < n; i++) {
      const x = i * step, y0 = ys[i]!, y1 = ys[(i + 1) % n]!, peak = Math.min(y0, y1) - h * (0.06 + r() * 0.16);
      poly(g, [x, y0, x + step * 0.46, peak, x + step + 1, y1, x + step + 1, h, x, h], '#33507c');
      poly(g, [x + step * 0.46, peak, x + step + 1, y1, x + step + 1, h, x + step * 0.62, h], '#27406a');
      poly(g, [x + step * 0.46, peak, x + step * 0.58, peak + h * 0.07, x + step * 0.48, peak + h * 0.05, x + step * 0.36, peak + h * 0.08], '#c9cfdc88');
    }
  } else if (layer === 1) {
    const n = Math.round(w / 30);
    g.fillStyle = '#172a48';
    g.fillRect(0, h * 0.74, w, h * 0.26);
    for (let i = 0; i < n; i++) {
      const x = (i + r() * 0.6) * (w / n), th = h * (0.14 + r() * 0.2), y = h * 0.78;
      poly(g, [x, y - th, x + th * 0.24, y, x - th * 0.24, y], '#172a48');
      poly(g, [x, y - th, x + th * 0.24, y, x, y], '#0f1d36');
    }
    // A village with lit windows, once per strip.
    const vx = w * 0.62, vy = h * 0.78;
    for (const [dx, bw, bh] of [[0, 26, 20], [30, 18, 32], [52, 30, 18], [-30, 22, 15]] as const) {
      poly(g, [vx + dx, vy, vx + dx, vy - bh, vx + dx + bw / 2, vy - bh - 10, vx + dx + bw, vy - bh, vx + dx + bw, vy], '#0f1d36');
      g.fillStyle = P.amber;
      g.fillRect(vx + dx + 5, vy - bh + 5, 4, 5);
      if (bw > 20) g.fillRect(vx + dx + bw - 9, vy - bh + 5, 4, 5);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const x = (i + 0.5) * (w / 3);
      line(g, `M${x} ${h}V${h * 0.14}M${x - 14} ${h * 0.2}H${x + 14}M${x - 10} ${h * 0.28}H${x + 10}`, '#0a1326', 4);
    }
    line(g, `M0 ${h * 0.2}Q${w / 6} ${h * 0.3} ${w / 3} ${h * 0.2}T${w * 2 / 3} ${h * 0.2}T${w} ${h * 0.2}`, '#0a132699', 1.2);
    g.fillStyle = '#0a1326';
    g.fillRect(0, h * 0.9, w, h * 0.1);
  }
  return c;
}

function curtain(g: G, x: number, y: number, w: number, h: number, dir: 1 | -1, st: Style): void {
  const tie = y + h * 0.66;
  const d = `M${x} ${y}H${x + dir * w}C${x + dir * w * 0.95} ${y + h * 0.3} ${x + dir * w * 0.5} ${y + h * 0.5} ${x + dir * w * 0.32} ${tie}C${x + dir * w * 0.55} ${y + h * 0.8} ${x + dir * w * 0.62} ${y + h * 0.95} ${x + dir * w * 0.68} ${y + h + 8}H${x}Z`;
  path(g, d, st.velvet);
  for (const k of [0.28, 0.56, 0.82]) {
    line(g, `M${x + dir * w * k} ${y + 2}Q${x + dir * w * k * 0.9} ${y + h * 0.4} ${x + dir * w * 0.2 * k} ${tie}`, st.velvet2, w * 0.09);
    line(g, `M${x + dir * w * 0.2 * k} ${tie}Q${x + dir * w * k * 0.6} ${y + h * 0.82} ${x + dir * w * 0.66 * k} ${y + h}`, st.velvet2, w * 0.08);
  }
  line(g, `M${x} ${tie}Q${x + dir * w * 0.2} ${tie + 4} ${x + dir * w * 0.34} ${tie}`, P.brass, 5);
}

function lamp(g: G, x: number, y: number, s: number, shade: string): void {
  line(g, `M${x} ${y - 16 * s}V${y}`, P.brass, 3 * s);
  path(g, `M${x - 20 * s} ${y + 18 * s}Q${x - 18 * s} ${y - 2 * s} ${x} ${y - 2 * s}T${x + 20 * s} ${y + 18 * s}Z`, shade);
  line(g, `M${x - 20 * s} ${y + 18 * s}H${x + 20 * s}`, P.brass, 3 * s);
  disc(g, x, y + 22 * s, 5 * s, P.amber);
}

function glow(g: G, x: number, y: number, r: number, a: number): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(255,226,160,${a})`);
  grad.addColorStop(1, 'rgba(255,226,160,0)');
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Wall, window frames and floor, with the windows left open. */
function paintWall(g: G, w: number, h: number, id: number, st: Style, windows: Rect[]): void {
  g.fillStyle = wash(g, 0, 0, 0, h, st.wall, st.wall2);
  g.fillRect(0, 0, w, h);
  // Ceiling: a dark curved roof with a brass edge.
  path(g, `M0 0H${w}V${h * 0.085}Q${w / 2} ${h * 0.025} 0 ${h * 0.085}Z`, st.wood2);
  line(g, `M0 ${h * 0.085}Q${w / 2} ${h * 0.025} ${w} ${h * 0.085}`, P.brass, 4);
  line(g, `M0 ${h * 0.085 + 8}Q${w / 2} ${h * 0.025 + 8} ${w} ${h * 0.085 + 8}`, '#c9973f66', 1.5);

  const floor = h * 0.92;
  const sill = h * 0.6;
  // Wainscot with inlaid fans.
  g.fillStyle = wash(g, 0, sill, 0, floor, st.wood, st.wood2);
  g.fillRect(0, sill, w, floor - sill);
  const panels = Math.max(3, Math.round(w / 120));
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    const x = i * pw;
    g.strokeStyle = '#c9973f77'; g.lineWidth = 1.5;
    g.strokeRect(x + 8, sill + 14, pw - 16, floor - sill - 24);
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.34;
      line(g, `M${x + pw / 2} ${floor - 18}L${x + pw / 2 + Math.cos(a) * pw * 0.3} ${floor - 18 + Math.sin(a) * pw * 0.3}`, k % 2 ? '#c9973f44' : '#dfa68a55', 3);
    }
  }
  g.fillStyle = P.brass; g.fillRect(0, sill, w, 6);
  g.fillStyle = '#fff5'; g.fillRect(0, sill, w, 1.5);
  // Carpet.
  g.fillStyle = st.velvet2; g.fillRect(0, floor, w, h - floor);
  g.fillStyle = P.brass; g.fillRect(0, floor, w, 3);
  for (let x = 0; x < w; x += 34) poly(g, [x + 17, floor + 8, x + 27, floor + (h - floor) / 2 + 2, x + 17, h - 4, x + 7, floor + (h - floor) / 2 + 2], '#c9973f40');

  for (const r of windows) {
    const arch = (grow: number): string => {
      const x = r.x - grow, y = r.y - grow, ww = r.w + grow * 2, hh = r.h + grow * 2, q = Math.min(30, ww * 0.18);
      return `M${x} ${y + hh}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + ww - q}Q${x + ww} ${y} ${x + ww} ${y + q}V${y + hh}Z`;
    };
    path(g, arch(9), st.wood2);
    path(g, arch(4), P.brass);
    g.save();
    g.globalCompositeOperation = 'destination-out';
    path(g, arch(0), '#000');
    g.restore();
  }
  // A brass luggage rack with the passengers' things.
  if (id !== BAGGAGE) {
    const y = h * 0.165;
    const bags: readonly [number, number, number, string][] = [[0.09, 46, 22, P.wood], [0.17, 26, 26, st.velvet], [0.46, 58, 18, P.moss], [0.77, 30, 30, P.blush], [0.86, 40, 20, P.midnight]];
    for (const [at, bw, bh, color] of bags) {
      const x = w * at, k = Math.min(1.2, h / 420);
      const ww = bw * k, hh = bh * k;
      if (bw === bh) {
        // A round hat box.
        path(g, `M${x} ${y - hh}H${x + ww}V${y}H${x}Z`, color);
        g.fillStyle = P.cream; g.fillRect(x - 2, y - hh, ww + 4, 5 * k);
        g.fillStyle = '#0003'; g.fillRect(x + ww * 0.62, y - hh + 5 * k, ww * 0.38, hh - 5 * k);
      } else {
        path(g, `M${x} ${y}V${y - hh + 5}Q${x} ${y - hh} ${x + 5} ${y - hh}H${x + ww - 5}Q${x + ww} ${y - hh} ${x + ww} ${y - hh + 5}V${y}Z`, color);
        line(g, `M${x + ww * 0.36} ${y - hh}v-5h${ww * 0.28}v5`, P.umber, 3);
        g.fillStyle = P.brass; g.fillRect(x + ww * 0.18, y - hh, 4 * k, hh); g.fillRect(x + ww * 0.76, y - hh, 4 * k, hh);
        g.fillStyle = '#0003'; g.fillRect(x + ww * 0.55, y - hh, ww * 0.21, hh);
      }
    }
    line(g, `M0 ${y + 2}H${w}M0 ${y + 11}H${w}`, P.brass, 3);
    for (let x = w * 0.04; x < w; x += w * 0.23) line(g, `M${x} ${y + 2}V${y + 12}Q${x} ${y + 24} ${x + 14} ${y + 24}`, P.brass, 3);
  } else {
    for (let x = 6; x < w; x += 44) {
      for (const y of [h * 0.13, h * 0.56]) disc(g, x, y, 2.5, '#0006');
      g.fillStyle = '#0000001c'; g.fillRect(x + 20, h * 0.09, 2, sill - h * 0.09);
    }
  }
}

/** The thing in front of passenger i: it hides the lower edge of the bust. */
function furniture(g: G, id: number, st: Style, cx: number, table: number, fw: number, floor: number, i: number): void {
  const x = cx - fw / 2, hh = floor - table;
  g.save();
  poly(g, [x + fw * 0.1, floor, x + fw * 0.95, floor, x + fw * 1.1, floor + hh * 0.2, x + fw * 0.3, floor + hh * 0.2], '#00000030');
  if (id === SALON) {
    // A velvet shell chair, fluted like a fan.
    const r = fw * 0.47, top = table - 8, base = floor - 14;
    const d = `M${cx - r} ${base}V${top + r * 0.45}C${cx - r} ${top + 2} ${cx - r * 0.55} ${top + 4} ${cx - r * 0.5} ${top + 14}Q${cx} ${top + r * 0.55} ${cx + r * 0.5} ${top + 14}C${cx + r * 0.55} ${top + 4} ${cx + r} ${top + 2} ${cx + r} ${top + r * 0.45}V${base}Z`;
    path(g, d, st.velvet);
    g.save();
    g.clip(new Path2D(d));
    for (let k = -4; k <= 4; k++) line(g, `M${cx} ${floor + r * 0.4}L${cx + k * r * 0.34} ${top - 10}`, k % 2 ? '#ffffff17' : '#00000030', r * 0.13);
    g.fillStyle = '#00000026'; g.fillRect(cx + r * 0.3, top, r, base - top);
    g.restore();
    line(g, d, P.brass, 2.5);
    path(g, `M${cx - r - 3} ${base}H${cx + r + 3}V${base + 8}H${cx - r - 3}Z`, st.velvet2);
    line(g, `M${cx - r * 0.8} ${base + 8}l-4 8M${cx + r * 0.8} ${base + 8}l4 8`, P.umber, 5);
  } else if (id === DINING) {
    // A round-cornered table under a white cloth.
    path(g, `M${x + 4} ${table + 8}H${x + fw - 4}L${x + fw} ${floor - 6}Q${x + fw * 0.82} ${floor - 18} ${x + fw * 0.66} ${floor - 6}Q${x + fw * 0.5} ${floor + 6} ${x + fw * 0.34} ${floor - 6}Q${x + fw * 0.18} ${floor - 18} ${x} ${floor - 6}Z`, '#fbf3e0');
    poly(g, [cx + fw * 0.1, table + 8, x + fw - 4, table + 8, x + fw, floor - 6, cx + fw * 0.2, floor - 6], '#d9c4a666');
    line(g, `M${x + 6} ${table + 18}H${x + fw - 6}`, P.burgundy, 2.5);
    path(g, `M${x + 2} ${table + 8}Q${cx} ${table - 2} ${x + fw - 2} ${table + 8}Z`, '#fffaf0');
    const kind = i % 3;
    const gx = x + fw * (kind === 1 ? 0.8 : 0.18);
    if (kind === 0) {
      // A bottle.
      path(g, `M${gx - 6} ${table + 5}V${table - 16}Q${gx - 6} ${table - 22} ${gx - 2.5} ${table - 24}V${table - 34}H${gx + 2.5}V${table - 24}Q${gx + 6} ${table - 22} ${gx + 6} ${table - 16}V${table + 5}Z`, P.moss);
      g.fillStyle = P.cream; g.fillRect(gx - 6, table - 12, 12, 8);
    } else if (kind === 1) {
      line(g, `M${gx} ${table + 5}V${table - 6}M${gx - 6} ${table + 5}H${gx + 6}`, '#8fa9b0', 2);
      path(g, `M${gx - 8} ${table - 20}H${gx + 8}Q${gx + 7} ${table - 6} ${gx} ${table - 6}T${gx - 8} ${table - 20}Z`, '#a9372fcc');
      line(g, `M${gx - 8} ${table - 20}H${gx + 8}`, '#fff', 1.5);
    } else {
      line(g, `M${gx} ${table + 5}V${table - 18}`, P.brass, 3);
      path(g, `M${gx - 13} ${table - 14}L${gx - 7} ${table - 30}H${gx + 7}L${gx + 13} ${table - 14}Z`, P.blush);
      disc(g, gx, table - 12, 3, P.amber);
    }
  } else if (id === GREEN || id === BLUE) {
    // A berth with a turned-down sheet.
    path(g, `M${x + 1} ${floor}V${table + 6}Q${x + 1} ${table - 2} ${x + 9} ${table - 2}H${x + fw - 9}Q${x + fw - 1} ${table - 2} ${x + fw - 1} ${table + 6}V${floor}Z`, st.velvet);
    path(g, `M${x + 1} ${table + 4}Q${cx} ${table - 6} ${x + fw - 1} ${table + 4}V${table + hh * 0.3}Q${cx} ${table + hh * 0.3 + 9} ${x + 1} ${table + hh * 0.3}Z`, '#fbf3e0');
    line(g, `M${x + 3} ${table + hh * 0.3 - 6}Q${cx} ${table + hh * 0.3 + 2} ${x + fw - 3} ${table + hh * 0.3 - 6}`, st.velvet, 3);
    for (let k = 1; k < 4; k++) line(g, `M${x + fw * k / 4} ${table + hh * 0.42}V${floor - 6}`, '#00000030', 2);
    g.fillStyle = '#00000030'; g.fillRect(cx + fw * 0.14, table + 6, fw * 0.36 - 1, hh - 6);
    g.fillStyle = P.brass; g.fillRect(x + 1, floor - 8, fw - 2, 4);
  } else {
    // Trunks and hat boxes with hotel labels.
    const trunk = ['#7a4a2c', '#465a4c', '#6b2f33'][i % 3]!;
    path(g, `M${x + 3} ${floor}V${table + 6}Q${x + 3} ${table} ${x + 10} ${table}H${x + fw - 10}Q${x + fw - 3} ${table} ${x + fw - 3} ${table + 6}V${floor}Z`, trunk);
    g.fillStyle = '#00000033'; g.fillRect(cx + fw * 0.12, table, fw * 0.36, hh);
    for (const k of [0.2, 0.74]) { g.fillStyle = P.umber; g.fillRect(x + fw * k, table, 8, hh); disc(g, x + fw * k + 4, table + hh * 0.45, 3, P.gold); }
    g.fillStyle = P.brass; g.fillRect(x + 3, table + hh * 0.28, fw - 6, 3);
    disc(g, cx - fw * 0.06, table + hh * 0.62, 12, P.cream);
    disc(g, cx - fw * 0.06, table + hh * 0.62, 8, i % 2 ? P.dusk : P.red);
    poly(g, [cx + fw * 0.06, table + hh * 0.7, cx + fw * 0.2, table + hh * 0.62, cx + fw * 0.24, table + hh * 0.76, cx + fw * 0.1, table + hh * 0.84], P.blush);
  }
  g.restore();
}

/** Things that stand in a carriage even when nobody is there. */
function fixtures(g: G, id: number, w: number, h: number): void {
  const floor = h * 0.92, sill = h * 0.6;
  if (id === SALON) {
    // A potted palm.
    const x = w - 24, y = floor - 34;
    for (const [dx, dy, bend] of [[-46, -84, -34], [-20, -112, -10], [8, -104, 16], [28, -66, 24], [-52, -46, -30]] as const) {
      path(g, `M${x} ${y}Q${x + bend} ${y + dy * 0.9} ${x + dx} ${y + dy}Q${x + bend * 0.3} ${y + dy * 0.55} ${x} ${y}`, P.moss);
      line(g, `M${x} ${y}Q${x + bend * 0.7} ${y + dy * 0.78} ${x + dx} ${y + dy}`, P.sage, 1.5);
    }
    poly(g, [x - 18, y - 4, x + 18, y - 4, x + 12, floor, x - 12, floor], P.brass);
    g.fillStyle = '#0003'; g.fillRect(x + 4, y - 4, 10, floor - y + 4);
  } else if (id === GREEN || id === BLUE) {
    // A ladder to the upper berth.
    for (const x of [12, 36]) line(g, `M${x} ${floor}L${x + 8} ${h * 0.2}`, P.brass, 4);
    for (let y = floor - 22; y > h * 0.24; y -= 30) line(g, `M${12 + (floor - y) / (floor - h * 0.2) * 8} ${y}h24`, P.brass, 3);
  } else if (id === BAGGAGE) {
    // Crates stacked at the sides and a hanging net.
    for (const [x, y, s] of [[-12, floor - 62, 62], [6, floor - 108, 46], [w - 58, floor - 70, 70]] as const) {
      g.fillStyle = '#9a6b3e'; g.fillRect(x, y, s, s);
      g.strokeStyle = P.umber; g.lineWidth = 4; g.strokeRect(x + 3, y + 3, s - 6, s - 6);
      line(g, `M${x + 5} ${y + 5}L${x + s - 5} ${y + s - 5}`, P.umber, 4);
    }
    // Two shelves of parcels and cases on each side.
    const colours = [P.burgundy, P.moss, '#9a6b3e', P.midnight, P.blush, P.paper, P.wood];
    let s = 5;
    const r = (): number => (s = (Math.imul(s, 48271) + 7) >>> 0) / 4294967296;
    for (const y of [h * 0.29, h * 0.46]) {
      for (const [from, to] of [[0, w * 0.26], [w * 0.75, w]] as const) {
        for (let x = from + 4; x < to - 18;) {
          const bw = Math.min(to - x - 2, 22 + r() * 30), bh = h * (0.05 + r() * 0.07), color = colours[Math.floor(r() * colours.length)]!;
          g.fillStyle = color; g.fillRect(x, y - bh, bw, bh);
          g.fillStyle = '#0003'; g.fillRect(x + bw * 0.68, y - bh, bw * 0.32, bh);
          if (r() < 0.5) { g.fillStyle = P.cream; g.fillRect(x + bw * 0.2, y - bh * 0.65, bw * 0.34, bh * 0.3); } else line(g, `M${x} ${y - bh / 2}H${x + bw}M${x + bw / 2} ${y - bh}V${y}`, P.brass, 1.5);
          x += bw + 3;
        }
        g.fillStyle = P.umber; g.fillRect(from, y, to - from, 6);
        g.fillStyle = '#0003'; g.fillRect(from, y + 6, to - from, 5);
      }
    }
    // Mail sacks under the windows.
    for (const [x, k] of [[w * 0.37, 1], [w * 0.62, 0.82]] as const) {
      const y = sill + 6, u = h * 0.085 * k;
      path(g, `M${x - u * 0.3} ${y - u * 1.5}Q${x} ${y - u * 1.25} ${x + u * 0.3} ${y - u * 1.5}L${x + u * 0.2} ${y - u * 1.1}Q${x + u} ${y - u * 0.5} ${x + u * 0.8} ${y + u * 0.3}H${x - u * 0.8}Q${x - u} ${y - u * 0.5} ${x - u * 0.2} ${y - u * 1.1}Z`, '#c3ad84');
      line(g, `M${x - u * 0.24} ${y - u * 1.1}H${x + u * 0.24}`, P.umber, 3);
      line(g, `M${x - u * 0.4} ${y - u * 0.4}H${x + u * 0.4}`, P.burgundy, 4);
    }
  } else {
    // A wine cooler by the door.
    const x = w - 20;
    line(g, `M${x - 6} ${floor}L${x} ${floor - 40}L${x + 6} ${floor}`, P.brass, 3);
    poly(g, [x - 15, floor - 66, x + 15, floor - 66, x + 11, floor - 38, x - 11, floor - 38], '#c7cdd2');
    line(g, `M${x - 3} ${floor - 66}L${x - 10} ${floor - 88}`, P.moss, 8);
  }
}

export function makeCarriage(id: number, w: number, h: number, dpr: number, count: number): Carriage {
  const st = STYLES[id]!;
  const n = id === BAGGAGE ? 2 : w > 520 ? 4 : 3;
  const margin = w * 0.06, gap = Math.max(22, w * 0.065);
  const top = h * (id === BAGGAGE ? 0.17 : 0.2);
  const ww = (w - margin * 2 - gap * (n - 1)) / n;
  const windows: Rect[] = Array.from({ length: n }, (_, i) => (id === BAGGAGE
    ? { x: i === 0 ? w * 0.3 : w * 0.56, y: top, w: w * 0.16, h: h * 0.2 }
    : { x: margin + i * (ww + gap), y: top, w: ww, h: h * 0.56 - top }));
  const viewY = top, viewH = Math.max(...windows.map((r) => r.h));
  const stripW = Math.max(480, Math.ceil(w * 1.4));
  const strips = [strip(stripW, viewH, dpr, 0), strip(stripW, viewH, dpr, 1), strip(stripW, viewH, dpr, 2)] as const;

  const [back, bg] = canvasOf(w * dpr, h * dpr);
  bg.scale(dpr, dpr);
  paintWall(bg, w, h, id, st, windows);
  if (id !== BAGGAGE) {
    // One velvet curtain at each end of the row, and a brass rod.
    const cw = Math.min(30, ww * 0.22);
    for (const r of windows) {
      curtain(bg, r.x - 5, r.y - 2, cw, r.h, 1, st);
      curtain(bg, r.x + r.w + 5, r.y - 2, cw, r.h, -1, st);
      line(bg, `M${r.x - 10} ${r.y - 1}H${r.x + r.w + 10}`, P.gold, 4);
    }
  }
  const lamps = id === BAGGAGE ? [w / 2] : windows.slice(1).map((r) => r.x - gap / 2);
  for (const x of lamps) {
    glow(bg, x, h * 0.3, h * 0.36, id === BAGGAGE ? 0.55 : 0.34);
    lamp(bg, x, id === BAGGAGE ? h * 0.13 : h * 0.24, id === BAGGAGE ? 1.3 : 0.8, id === BLUE ? '#8fa8cc' : id === GREEN ? '#a9bd9a' : P.blush);
  }
  fixtures(bg, id, w, h);
  addGrain(bg, back.width, back.height);

  const { rects, table } = seats(count, w, h);
  const [front, fg] = canvasOf(w * dpr, h * dpr);
  fg.scale(dpr, dpr);
  const floor = h * 0.93;
  // An empty carriage still has its furniture.
  const places = count ? rects : seats(3, w, h).rects;
  places.forEach((r, i) => furniture(fg, id, st, r.x + r.w / 2, table, Math.min(r.w * 0.94, 220), floor, i));
  // In a wide carriage the empty seats carry on to both walls.
  const size = Math.min(places[0]!.w * 0.94, 220);
  const left = places[0]!.x + places[0]!.w / 2, right = places[places.length - 1]!.x + places[places.length - 1]!.w / 2;
  for (let k = 1; k < 8; k++) {
    for (const x of [left - k * size * 1.35, right + k * size * 1.35]) {
      if (x - size / 2 > 40 && x + size / 2 < w - 56) furniture(fg, id, st, x, table, size, floor, k);
    }
  }
  addGrain(fg, front.width, front.height);

  const [sky, sg] = canvasOf(4, viewH * dpr);
  sg.fillStyle = wash(sg, 0, 0, 0, viewH * dpr, P.navy, '#4a6a97');
  sg.fillRect(0, 0, 4, viewH * dpr);

  const speeds = [7, 34, 210];
  return {
    draw(g, t, sitters) {
      // The view outside, only where the windows are.
      g.drawImage(sky, 0, viewY, w, viewH);
      const mx = w * 0.72, my = viewY + viewH * 0.24;
      disc(g, mx, my, 26, '#f4d58e22');
      disc(g, mx, my, 15, P.amber);
      for (let k = 0; k < 3; k++) {
        const off = (t * speeds[k]!) % stripW;
        for (let x = -off; x < w; x += stripW) g.drawImage(strips[k]!, x, viewY, stripW, viewH);
      }
      g.drawImage(back, 0, 0, w, h);
      sitters.forEach((s, i) => {
        const r = rects[i];
        if (!r) return;
        const img = bust(s.look, s.mood, r.w * dpr);
        // The carriage rocks them gently; a flustered one trembles.
        const sway = Math.sin(t * 1.9 + i * 2.1) * 1.3 + (s.mood === 'nervous' ? Math.sin(t * 34) * 0.8 : 0);
        g.drawImage(img, r.x + sway, r.y + Math.abs(Math.sin(t * 3.8 + i)) * 1.2, img.width / dpr, img.height / dpr);
      });
      g.drawImage(front, 0, 0, w, h);
    },
  };
}
