// Passengers, assembled from parts in a 200 x 240 box. Flat shapes, one hard shadow down the right side of
// everything, and a long deco nose: the manner of a travel poster.
import type { Look } from '../core/types';
import { addGrain, canvasOf, disc, line, P, path, poly, wash } from './palette';

export type Mood = 'calm' | 'nervous' | 'caught';
export const BUST_W = 200, BUST_H = 240;

const SKIN = [['#f4d3b5', '#dba587'], ['#eec19c', '#cc8f6e'], ['#d9a47a', '#b37a57'], ['#b97f5a', '#925c42']] as const;
const HAIR = ['#2a1f24', '#5b2f1f', '#a9542f', '#d3a14c', '#b9b2a6'] as const;
const CLOTH = [P.burgundy, P.midnight, P.moss, P.ink, '#8c5a34', '#4b3a63'] as const;
const ACCENT = [P.brass, P.blush, P.sage, P.red, P.cream] as const;

const FACES = [
  // oval, long, square-jawed, round, heart-shaped, angular
  'M100 48C128 48 141 68 141 100C141 136 122 166 100 166S59 136 59 100C59 68 72 48 100 48Z',
  'M100 44C124 44 137 62 137 98C137 140 116 174 100 174S63 140 63 98C63 62 76 44 100 44Z',
  'M100 50C130 50 142 66 142 98L140 130L120 160Q100 170 80 160L60 130L58 98C58 66 70 50 100 50Z',
  'M100 52C132 52 146 74 146 106C146 142 125 164 100 164S54 142 54 106C54 74 68 52 100 52Z',
  'M100 50C132 50 144 70 142 98C140 128 112 168 100 168S60 128 58 98C56 70 68 50 100 50Z',
  'M100 48C124 48 136 66 137 90L144 112L128 142L108 168H92L72 142L56 112L63 90C64 66 76 48 100 48Z',
];

type G = CanvasRenderingContext2D;

/** Runs `draw` clipped to the right half of x >= 100, for the shadow side. */
function shade(g: G, d: string, color: string, from = 104): void {
  g.save();
  g.clip(new Path2D(d));
  poly(g, [from, 0, 200, 0, 200, 240, from - 8, 240], color);
  g.restore();
}

function hairBack(g: G, look: Look): void {
  const c = HAIR[look.hair]!;
  if (!look.female) return;
  if (look.hairStyle === 0) path(g, 'M100 34C58 34 46 72 50 116L44 162Q70 172 84 150H116Q130 172 156 162L150 116C154 72 142 34 100 34Z', c);
  else if (look.hairStyle === 1) path(g, 'M100 36C62 36 44 66 50 102C36 122 60 134 46 154C34 176 62 196 80 180L100 150L120 180C138 196 166 176 154 154C140 134 164 122 150 102C156 66 138 36 100 36Z', c);
  else if (look.hairStyle === 2) { disc(g, 142, 62, 24, c); disc(g, 100, 92, 52, c); } else path(g, 'M100 36C60 36 48 70 50 106C52 150 36 178 30 206Q66 210 82 170L118 170Q134 210 170 206C164 178 148 150 150 106C152 70 140 36 100 36Z', c);
}

/** Jobs, as indexed in core/words.ts. */
const ANTIQUE = 0, OPERA = 1, JOURNALIST = 2, NOVELIST = 3, JEWELLER = 4, DIPLOMAT = 5, PIANIST = 6, ARCHAEOLOGIST = 7,
  COUTURIER = 8, INSPECTOR = 9, PAINTER = 10, SILK = 11, OFFICER = 12, SURGEON = 13, CAPTAIN = 14, ACTOR = 15;

const COATS = [
  // sloping, square, average
  'M100 160C72 164 44 180 34 206L20 240H180L166 206C156 180 128 164 100 160Z',
  'M100 160C70 160 24 166 14 186L6 240H194L186 186C176 166 130 160 100 160Z',
  'M100 160C64 164 30 178 18 204L8 240H192L182 204C170 178 136 164 100 160Z',
];

function coatBase(g: G, look: Look, color: string): void {
  const coat = COATS[look.shoulders]!;
  path(g, coat, color);
  shade(g, coat, '#00000040', 116);
}

function shirtFront(g: G): void {
  path(g, 'M80 166L100 232L120 166L100 176Z', '#f6ecd9');
  path(g, 'M84 164L100 178L88 188Z', '#fffaf0');
  path(g, 'M116 164L100 178L112 188Z', '#e8dcc4');
}
function lapels(g: G): void {
  path(g, 'M80 164L96 214L68 224L58 172Z', '#ffffff1f');
  path(g, 'M120 164L104 214L132 224L142 172Z', '#00000033');
}
function bowTie(g: G): void {
  path(g, 'M100 180L82 170V192ZM100 180L118 170V192Z', P.ink);
  disc(g, 100, 181, 5, '#3a3645');
}
function necktie(g: G, color: string): void {
  path(g, 'M94 178H106L103 188L109 222L100 232L91 222L97 188Z', color);
}
function pearls(g: G): void {
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, x = 74 + 52 * t, y = 174 + 46 * 4 * t * (1 - t) * 0.62;
    disc(g, x, y, 4.2, '#f6ecd9');
    disc(g, x - 1, y - 1, 1.4, '#fff');
  }
}

function neck(g: G, skin: readonly [string, string]): void {
  path(g, 'M84 140H116V176Q100 188 84 176Z', skin[0]);
  path(g, 'M84 140H116V158Q100 172 84 156Z', skin[1]);
}

/** Clothes follow the job. */
function body(g: G, look: Look): void {
  const cloth = CLOTH[look.cloth]!, accent = ACCENT[look.accent]!;
  const skin = SKIN[look.skin]!;
  const tie = accent === P.cream ? P.red : accent;
  const evening = look.job === OPERA || look.job === DIPLOMAT || look.job === PIANIST || look.job === ACTOR;

  if (look.job === OFFICER) {
    coatBase(g, look, look.cloth % 2 ? P.moss : P.burgundy);
    neck(g, skin);
    path(g, 'M80 162Q100 176 120 162L123 180Q100 192 77 180Z', P.wine);
    line(g, 'M100 186V240', P.brass, 4);
    for (const y of [196, 214, 232]) {
      line(g, `M78 ${y}H122`, P.brass, 3);
      disc(g, 100, y, 5, P.gold); disc(g, 76, y, 4, P.gold); disc(g, 124, y, 4, P.gold);
    }
    poly(g, [28, 192, 62, 174, 70, 186, 36, 206], P.brass);
    poly(g, [172, 192, 138, 174, 130, 186, 164, 206], '#9b6f2a');
    // Medals.
    for (const [x, c] of [[48, P.red], [62, P.sage]] as const) { poly(g, [x - 5, 210, x + 5, 210, x + 3, 222, x - 3, 222], c); disc(g, x, 228, 6, P.gold); }
  } else if (look.job === CAPTAIN) {
    coatBase(g, look, '#152341');
    neck(g, skin);
    shirtFront(g);
    necktie(g, P.ink);
    lapels(g);
    for (const y of [202, 220, 238]) { disc(g, 70, y, 5.5, P.gold); disc(g, 130, y, 5.5, P.gold); }
    for (const y of [188, 196]) { line(g, `M26 ${y + 8}L56 ${y - 10}`, P.gold, 3.5); line(g, `M174 ${y + 8}L144 ${y - 10}`, P.brass, 3.5); }
  } else if (evening && !look.female) {
    coatBase(g, look, P.ink);
    neck(g, skin);
    shirtFront(g);
    lapels(g);
    bowTie(g);
    disc(g, 100, 204, 2.6, P.ink); disc(g, 100, 218, 2.6, P.ink);
    if (look.job === DIPLOMAT) { path(g, 'M64 176L150 240H132L58 190Z', P.red); disc(g, 138, 224, 9, P.gold); disc(g, 138, 224, 4, P.cream); }
    else disc(g, 62, 206, 7, accent); // a buttonhole
  } else if (evening) {
    // A gown: bare shoulders, straps and jewels.
    coatBase(g, look, skin[0]);
    neck(g, skin);
    const gown = 'M34 206Q68 196 100 218Q132 196 166 206L186 240H14Z';
    path(g, gown, cloth); shade(g, gown, '#00000040', 116);
    line(g, 'M60 200L72 170M140 200L128 170', cloth, 6);
    if (look.dress % 2) pearls(g);
    else { line(g, 'M80 176Q100 200 120 176', P.gold, 3); poly(g, [100, 192, 108, 202, 100, 214, 92, 202], P.red); }
    if (look.job === OPERA) {
      // A stole over both arms.
      for (const d of ['M42 192Q30 214 44 240', 'M158 192Q170 214 156 240']) { line(g, d, accent, 24); line(g, d, '#00000022', 4); }
    }
  } else if (look.job === JOURNALIST || look.job === ARCHAEOLOGIST) {
    // Travelling clothes: a belted greatcoat, wide collar, scarf.
    coatBase(g, look, look.job === ARCHAEOLOGIST ? '#9a7b4f' : '#8b7355');
    neck(g, skin);
    path(g, 'M76 162Q100 184 124 162L130 182Q100 204 70 182Z', tie);
    path(g, 'M88 190L112 196L116 230H90Z', tie);
    path(g, 'M72 164L90 212L54 200L52 176Z', '#c4a878');
    path(g, 'M128 164L110 212L146 200L148 176Z', '#6d5638');
    line(g, 'M22 232H178', '#4a3824', 9);
    g.fillStyle = P.brass; g.fillRect(90, 225, 20, 14);
    for (const x of [62, 138]) disc(g, x, 214, 5, '#4a3824');
  } else if (look.job === PAINTER) {
    coatBase(g, look, '#e6d7b8');
    neck(g, skin);
    path(g, 'M100 182L70 170L74 204ZM100 182L130 170L126 204Z', P.ink);
    path(g, 'M96 182L86 228L98 222L102 190ZM104 182L116 224L104 222Z', P.ink);
    disc(g, 100, 182, 7, '#3a3645');
    for (const [x, y, r, c] of [[48, 212, 7, P.red], [62, 228, 4, P.sage], [150, 208, 5, P.midnight], [138, 230, 8, P.brass]] as const) disc(g, x, y, r, c);
  } else {
    coatBase(g, look, cloth);
    neck(g, skin);
    if (look.female) {
      if (look.job === SILK) {
        path(g, 'M58 170Q100 224 142 170L188 214L150 240Q100 200 50 240L12 214Z', accent);
        for (const d of ['M44 196L74 226', 'M62 182L92 216', 'M156 196L126 226', 'M138 182L108 216']) line(g, d, '#7d1f2e66', 4);
        disc(g, 100, 204, 8, P.gold);
      } else if (look.dress === 0) {
        const fur = ['#e9d9bd', '#8a5a3c', '#3a2c30', '#b9b2a6'][look.accent % 4]!;
        for (let i = 0; i <= 8; i++) {
          const x = 36 + i * 16, y = 180 - Math.abs(4 - i) + (Math.abs(4 - i) < 2 ? 20 - Math.abs(4 - i) * 8 : (4 - Math.abs(4 - i)) * 2);
          disc(g, x, y, 17, fur);
          line(g, `M${x - 9} ${y + 4}Q${x} ${y + 12} ${x + 9} ${y + 4}`, '#00000026', 3);
        }
      } else if (look.dress === 1) {
        path(g, 'M70 172Q100 236 130 172Q100 186 70 172Z', skin[0]);
        pearls(g);
      } else if (look.dress === 2) {
        path(g, 'M82 168L100 196L118 168L132 174L100 224L68 174Z', accent);
        disc(g, 100, 198, 9, P.gold);
        disc(g, 100, 198, 4.5, P.burgundy);
      } else {
        path(g, 'M72 166Q100 190 128 166L136 184Q100 210 64 184Z', accent);
        path(g, 'M118 188L148 240H122L106 198Z', accent);
        line(g, 'M72 176Q100 198 128 176', '#00000030', 3);
      }
    } else {
      shirtFront(g);
      if (look.job === SILK || look.job === NOVELIST) {
        path(g, 'M82 164Q100 182 118 164L124 182Q100 206 76 182Z', accent);
        path(g, 'M92 192L112 196L106 232H92Z', accent);
      } else if (look.dress % 2) necktie(g, tie);
      else bowTie(g);
      lapels(g);
      if (look.job === INSPECTOR || look.job === ANTIQUE) { path(g, 'M74 206L100 232L126 206L130 240H70Z', '#9a7b4f'); line(g, 'M76 220Q100 244 124 222', P.gold, 2.5); }
    }
  }
  if (look.job === COUTURIER) {
    // The tape measure never leaves the neck.
    for (const d of ['M82 164C74 188 68 214 70 240', 'M118 164C126 188 134 206 130 232']) {
      line(g, d, '#f4d35e', 11);
      g.save(); g.setLineDash([1.2, 9]); line(g, d, '#22142099', 6); g.restore();
    }
    disc(g, 130, 234, 6, '#c9ced6');
  }
  if (look.job === SURGEON) {
    line(g, 'M82 166C68 198 78 214 96 214C112 214 118 198 116 168', '#3a3645', 4);
    disc(g, 96, 222, 10, '#c9ced6'); disc(g, 96, 222, 5, '#8b93a0');
  }
}

/** A hand with a cuff, closed round whatever it holds. */
function hand(g: G, x: number, y: number, skin: readonly [string, string], cuff: string): void {
  // Sleeve and cuff, then the back of a fist: four fingers curled over, the thumb across the top.
  path(g, `M${x - 12} ${y + 20}L${x + 12} ${y + 20}L${x + 19} 240H${x - 19}Z`, cuff);
  line(g, `M${x - 12} ${y + 21}H${x + 12}`, '#f6ecd9', 6);
  path(g, `M${x - 12} ${y - 4}H${x + 8}L${x + 11} ${y + 19}H${x - 11}Z`, skin[0]);
  for (const dy of [-3, 4, 11]) {
    line(g, `M${x - 11} ${y + dy}H${x + 9}`, skin[1], 8.5);
    line(g, `M${x - 11} ${y + dy - 1}H${x + 8}`, skin[0], 6);
  }
  line(g, `M${x + 13} ${y + 13}Q${x + 15} ${y - 6} ${x + 1} ${y - 10}`, skin[1], 9.5);
  line(g, `M${x + 12} ${y + 12}Q${x + 13} ${y - 6} ${x + 1} ${y - 10}`, skin[0], 6.5);
}

/** What the passenger holds, at chest height so that a chair back does not hide it. */
function prop(g: G, look: Look): void {
  const skin = SKIN[look.skin]!;
  const cuff = look.job === OFFICER ? P.wine : look.female && (look.job === OPERA || look.job === ACTOR || look.job === PIANIST || look.job === DIPLOMAT) ? skin[1] : '#2c2430';
  // Held on the side the head is turned away from.
  const left = look.turn > 0 || (look.turn === 0 && look.dress % 2 === 0);
  const x = left ? 40 : 160, d = left ? 1 : -1;
  const fan = (): void => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.12 + i * 0.085), b = a + Math.PI * 0.085;
      poly(g, [x, 204, x + Math.cos(a) * 54, 204 + Math.sin(a) * 54, x + Math.cos(b) * 54, 204 + Math.sin(b) * 54], i % 2 ? P.blush : P.cream);
      line(g, `M${x} 204L${x + Math.cos(a) * 54} ${204 + Math.sin(a) * 54}`, P.burgundy, 2);
    }
    hand(g, x, 200, skin, cuff);
  };
  switch (look.job) {
    case OFFICER: case ARCHAEOLOGIST:
      line(g, `M${x} 190L${x + d * 4} 240`, '#3a2418', 8);
      disc(g, x, 180, 11, P.gold); disc(g, x - 3, 177, 3, '#fff6');
      hand(g, x, 196, skin, cuff);
      break;
    case DIPLOMAT:
      line(g, `M${x} 184L${x + d * 36} 150`, P.ink, 4.5);
      line(g, `M${x + d * 36} 150L${x + d * 46} 141`, '#fbf3e2', 5.5);
      hand(g, x, 188, skin, cuff);
      break;
    case NOVELIST: case JOURNALIST: {
      const book = look.job === NOVELIST ? CLOTH[(look.cloth + 2) % CLOTH.length]! : '#e9dcbc';
      poly(g, [x - 24, 162, x + 22, 166, x + 20, 224, x - 26, 220], book);
      poly(g, [x - 24, 162, x - 17, 163, x - 19, 221, x - 26, 220], '#00000044');
      if (look.job === NOVELIST) { g.fillStyle = P.brass; g.fillRect(x - 12, 176, 26, 6); g.fillRect(x - 12, 186, 18, 3); }
      else { for (let y = 176; y < 210; y += 7) line(g, `M${x - 14} ${y}H${x + 12}`, '#7a6a55', 2); line(g, `M${x + 14} 156L${x + 2} 186`, P.brass, 5); }
      hand(g, x + d * 8, 206, skin, cuff);
      break;
    }
    case PIANIST:
      poly(g, [x - 26, 164, x + 20, 158, x + 28, 218, x - 18, 224], '#fbf3e2');
      for (let y = 174; y < 214; y += 14) {
        for (let k = 0; k < 3; k++) line(g, `M${x - 19} ${y + k * 3.5}L${x + 20} ${y - 4 + k * 3.5}`, '#2c243088', 1);
        disc(g, x - 8, y + 4, 2.6, P.ink); disc(g, x + 8, y - 1, 2.6, P.ink);
      }
      hand(g, x, 208, skin, cuff);
      break;
    case OPERA: case ACTOR: case SILK:
      if (look.female) fan();
      else if (look.job === SILK) {
        poly(g, [x - 16, 172, x + 16, 172, x + 16, 226, x - 16, 226], ACCENT[(look.accent + 1) % ACCENT.length]!);
        for (let y = 180; y < 224; y += 10) line(g, `M${x - 16} ${y}H${x + 16}`, '#7d1f2e88', 3);
        hand(g, x, 204, skin, cuff);
      }
      break;
    case PAINTER:
      line(g, `M${x} 196L${x + d * 18} 140`, '#8a5a3c', 5);
      line(g, `M${x + d * 16} 147L${x + d * 19} 137`, '#c9ced6', 7);
      path(g, `M${x + d * 19 - 6} 139Q${x + d * 24} 118 ${x + d * 19 + 6} 137Z`, P.red);
      hand(g, x, 192, skin, cuff);
      break;
    case ANTIQUE:
      line(g, `M${x} 196L${x + d * 8} 174`, '#3a2418', 7);
      disc(g, x + d * 14, 158, 20, '#cfe3e355');
      g.beginPath(); g.arc(x + d * 14, 158, 20, 0, Math.PI * 2); g.strokeStyle = P.brass; g.lineWidth = 5; g.stroke();
      line(g, `M${x + d * 14 - 10} 150L${x + d * 14 - 2} 144`, '#fff', 3);
      hand(g, x, 194, skin, cuff);
      break;
    case JEWELLER:
      hand(g, x, 190, skin, cuff);
      poly(g, [x - 11, 170, x - 5, 162, x + 5, 162, x + 11, 170, x, 184], P.sage);
      poly(g, [x - 11, 170, x + 11, 170, x, 184], P.moss);
      line(g, `M${x - 16} 160L${x - 21} 154M${x + 14} 158L${x + 19} 151`, P.cream, 2.5);
      break;
    case INSPECTOR:
      poly(g, [x - 24, 178, x - 6, 178, x - 2, 186, x + 24, 186, x + 24, 230, x - 24, 230], '#c49a5c');
      g.fillStyle = P.cream; g.fillRect(x - 14, 196, 28, 12);
      line(g, `M${x - 9} 202H${x + 9}`, P.burgundy, 2);
      hand(g, x + d * 10, 212, skin, cuff);
      break;
    case CAPTAIN:
      line(g, `M${x} 190L${x + d * 20} 164`, P.brass, 14);
      line(g, `M${x + d * 18} 167L${x + d * 34} 147`, P.gold, 10);
      line(g, `M${x + d * 32} 150L${x + d * 36} 145`, P.ink, 12);
      hand(g, x, 188, skin, cuff);
      break;
    default: break;
  }
}

function eyes(g: G, look: Look, mood: Mood): void {
  const open = mood !== 'calm';
  const y = 100;
  for (const [x0, side] of [[79, -1], [121, 1]] as const) {
    // The far eye of a turned head is narrower and closer in.
    const far = look.turn !== 0 && side === look.turn;
    const x = far ? x0 - side * 3 : x0, w = far ? 9 : 12;
    if (open) {
      path(g, `M${x - w} ${y}Q${x} ${y - 11} ${x + w} ${y}Q${x} ${y + 10} ${x - w} ${y}Z`, '#fbf3e2');
      disc(g, x + (mood === 'nervous' ? 4 : 0), y, mood === 'caught' ? 3.2 : 4.4, P.ink);
      line(g, `M${x - w - 1} ${y}Q${x} ${y - 13} ${x + w + 1} ${y}`, P.ink, 3);
    } else if (look.eyeShape === 0) {
      // The heavy lid of the period.
      path(g, `M${x - w} ${y}Q${x} ${y - 7} ${x + w} ${y}Q${x} ${y + 6} ${x - w} ${y}Z`, '#fbf3e2');
      disc(g, x + 1 + look.turn * 2, y - 0.5, 4, P.ink);
      line(g, `M${x - w - 1} ${y}Q${x} ${y - 9} ${x + w + 1} ${y - 1}`, P.ink, 4);
    } else if (look.eyeShape === 1) {
      // Round and attentive.
      disc(g, x, y, w * 0.62, '#fbf3e2');
      disc(g, x + look.turn * 2, y + 0.5, 4.2, P.ink);
      disc(g, x + look.turn * 2 - 1.5, y - 1, 1.3, '#fff');
      line(g, `M${x - w * 0.7} ${y - 4}Q${x} ${y - 11} ${x + w * 0.7} ${y - 4}`, P.ink, 2.2);
    } else if (look.eyeShape === 2) {
      // Narrowed: a dot and two straight lids.
      disc(g, x + look.turn * 2, y + 1, 3.6, P.ink);
      line(g, `M${x - w} ${y - 3}L${x + w} ${y - 3 + side}`, P.ink, 3.4);
      line(g, `M${x - w + 3} ${y + 7}Q${x} ${y + 9} ${x + w - 3} ${y + 7}`, '#7d1f2e44', 2);
    } else {
      // Contented: eyes like two little arches.
      line(g, `M${x - w + 1} ${y + 2}Q${x} ${y - 9} ${x + w - 1} ${y + 2}`, P.ink, 3.6);
    }
    if (look.female && !open) line(g, `M${x + side * w} ${y - 1}L${x + side * (w + 6)} ${y - 6}`, P.ink, 3);
    if (look.age === 2) line(g, `M${x + side * (w + 3)} ${y + 3}l${side * 6} 3M${x + side * (w + 2)} ${y + 7}l${side * 4} 5`, '#7d1f2e55', 1.6);
    const lift = mood === 'caught' ? -9 : mood === 'nervous' ? -4 : 0;
    const tilt = mood === 'nervous' ? side * 5 : 0;
    const by = y - 17 + lift;
    const brow = look.hair === 4 ? '#8d867b' : HAIR[Math.min(look.hair, 2)]!;
    const thick = look.female ? 3.2 : look.age === 2 ? 7 : 5;
    const arch = look.female || look.eyeShape === 1;
    line(g, arch ? `M${x - w - 2} ${by + 3 + tilt / 2}Q${x} ${by - 7} ${x + w + 2} ${by + 1 - tilt / 2}`
      : look.eyeShape === 2 ? `M${x - w - 2} ${by - side * 2 + 1 + tilt}L${x + w + 2} ${by + side * 2 + 1 - tilt}`
        : `M${x - w - 2} ${by + 1 + tilt}L${x + 3} ${by - 3}L${x + w + 2} ${by + 1 - tilt}`, brow, thick);
  }
}

function nose(g: G, look: Look, skin: readonly [string, string]): void {
  const dir = look.turn < 0 ? -1 : 1;
  g.save();
  g.translate(100, 0);
  g.scale(dir, 1);
  const deep = '#7d1f2e66';
  switch (look.nose) {
    case 0: path(g, 'M1 88L11 122Q12 128 4 128H-6Q-8 126 -4 123L3 122Z', skin[1]); line(g, 'M-7 127Q1 132 9 127', deep, 2.5); break;
    case 1: path(g, 'M1 90Q17 108 12 114L15 122Q12 130 2 126L-4 128Q-6 124 0 122L6 120Z', skin[1]); line(g, 'M-6 128Q2 132 11 126', deep, 2.5); break;
    case 2: line(g, 'M2 96L5 114', skin[1], 4); disc(g, 3, 122, 8, skin[1]); line(g, 'M-6 126Q2 134 11 125', deep, 2.5); break;
    case 3: path(g, 'M2 94L8 114Q18 122 10 128H-10Q-16 124 -8 118L-2 120L2 118Z', skin[1]); line(g, 'M-9 128Q0 132 10 128', deep, 2.5); break;
    case 4: line(g, 'M2 90L7 124', skin[1], 5); line(g, 'M7 124L-4 126', deep, 2.5); break;
    default: path(g, 'M1 96L8 114Q13 120 6 122L-5 123Q-3 118 3 119Z', skin[1]); line(g, 'M-5 123Q1 127 8 121', deep, 2.5);
  }
  g.restore();
}

function beard(g: G, look: Look): void {
  if (!look.beard) return;
  const c = look.hair === 4 ? '#cfc8bb' : HAIR[Math.min(look.hair, 3)]!;
  if (look.beard === 1) {
    const d = 'M60 112C64 134 76 138 88 136Q100 130 112 136C124 138 136 134 140 112C146 150 128 182 100 184C72 182 54 150 60 112Z';
    path(g, d, c); shade(g, d, '#00000030', 110);
  } else if (look.beard === 2) {
    path(g, 'M86 150Q100 158 114 150Q112 174 100 184Q88 174 86 150Z', c);
  } else {
    path(g, 'M58 96L68 100Q70 130 86 142Q70 148 60 130Z', c);
    path(g, 'M142 96L132 100Q130 130 114 142Q130 148 140 130Z', c);
  }
}

function age(g: G, look: Look): void {
  if (look.age !== 2) return;
  const c = '#7d1f2e40';
  line(g, 'M82 72Q100 68 118 72M86 80Q100 77 114 80', c, 1.6);
  line(g, 'M84 128Q76 138 80 148M116 128Q124 138 120 148', c, 2);
}

function veil(g: G, look: Look): void {
  if (!look.veil) return;
  const d = 'M52 74Q100 60 150 74L146 110Q124 120 100 112Q76 120 56 110Z';
  g.save();
  g.clip(new Path2D(d));
  for (let i = -8; i < 20; i++) {
    line(g, `M${40 + i * 11} 56l60 70`, '#22142055', 0.9);
    line(g, `M${60 + i * 11} 56l-60 70`, '#22142055', 0.9);
  }
  for (const [x, y] of [[66, 90], [88, 80], [132, 92], [112, 108], [72, 106]] as const) disc(g, x, y, 2.4, '#221420aa');
  g.restore();
}

function mouth(g: G, look: Look, mood: Mood, skin: readonly [string, string]): void {
  const y = 142;
  if (mood === 'caught') {
    path(g, `M91 ${y}Q100 ${y - 8} 109 ${y}Q100 ${y + 17} 91 ${y}Z`, P.wine);
  } else if (mood === 'nervous') {
    line(g, `M87 ${y + 4}Q93 ${y - 2} 100 ${y + 2}T113 ${y}`, look.female ? P.red : P.wine, 3.5);
  } else if (look.female) {
    const red = [P.red, P.burgundy, '#b9503f', P.wine][look.mouth]!;
    path(g, `M87 ${y}Q93 ${y - 8} 100 ${y - 3}Q107 ${y - 8} 113 ${y}Q100 ${y + 2} 87 ${y}Z`, red);
    path(g, `M87 ${y}Q100 ${y + 2} 113 ${y}Q100 ${y + 13} 87 ${y}Z`, red);
    line(g, `M95 ${y + 4}Q99 ${y + 6} 104 ${y + 4}`, '#ffffff55', 2);
  } else {
    line(g, `M89 ${y + 3}Q100 ${y + 7} 111 ${y + 2}`, P.wine, 3.5);
    line(g, `M93 ${y + 12}Q100 ${y + 14} 107 ${y + 12}`, skin[1], 2.5);
  }
  if (!look.female && look.mouth > 0) {
    const c = look.hair === 4 ? '#cfc8bb' : HAIR[Math.min(look.hair, 3)]!;
    if (look.mouth === 1) path(g, 'M100 130C110 126 116 138 134 128C130 146 108 144 100 136C92 144 70 146 66 128C84 138 90 126 100 130Z', c);
    else if (look.mouth === 2) path(g, 'M100 131L120 137L118 140L100 136L82 140L80 137Z', c);
    else path(g, 'M100 129C118 127 126 140 124 154Q112 142 100 140Q88 142 76 154C74 140 82 127 100 129Z', c);
  }
}

function hairFront(g: G, look: Look): void {
  const c = HAIR[look.hair]!;
  const gloss = '#ffffff30';
  if (look.female) {
    if (look.hairStyle === 0) {
      path(g, 'M58 96C52 52 72 36 100 36S150 52 142 96L136 74Q100 66 66 76Z', c);
      line(g, 'M74 56Q92 44 118 48', gloss, 5);
    } else if (look.hairStyle === 1) {
      path(g, 'M58 100C50 56 70 40 102 40C132 40 150 58 142 100C136 82 140 72 122 70C108 86 90 62 76 76C66 84 66 90 58 100Z', c);
      line(g, 'M70 62Q84 52 92 62T116 58T136 68', gloss, 4);
    } else if (look.hairStyle === 2) {
      path(g, 'M59 98C54 54 76 40 102 40C134 40 148 62 141 98C134 72 112 62 92 60Q74 68 59 98Z', c);
      line(g, 'M76 62Q94 46 122 54', gloss, 5);
    } else {
      path(g, 'M58 104C50 56 72 38 102 38C132 38 150 60 142 104C138 76 118 68 108 52C100 74 78 78 66 84Z', c);
      line(g, 'M72 66Q92 62 102 46', gloss, 5);
    }
    return;
  }
  if (look.hairStyle === 0) {
    path(g, 'M59 96C52 58 72 40 100 40S148 56 141 96L134 72Q112 76 94 60Q82 74 66 72Z', c);
    line(g, 'M94 58Q110 46 130 60', gloss, 4);
  } else if (look.hairStyle === 1) {
    // Receding: only the sides.
    path(g, 'M60 100C54 76 62 62 74 54C70 68 68 74 68 98ZM140 100C146 76 138 62 126 54C130 68 132 74 132 98Z', c);
    line(g, 'M82 58Q98 50 112 56', '#ffffff55', 4);
  } else if (look.hairStyle === 2) {
    for (const [x, y, r] of [[68, 72, 13], [78, 56, 15], [96, 48, 16], [116, 50, 15], [130, 62, 14], [136, 80, 10], [62, 88, 9]] as const) disc(g, x, y, r, c);
    line(g, 'M84 48Q96 40 110 46', gloss, 4);
  } else {
    path(g, 'M58 94C54 50 78 36 108 40C136 42 148 62 142 94C136 72 130 68 118 66C96 68 78 62 70 66Q62 74 58 94Z', c);
    line(g, 'M70 56Q100 38 132 56', gloss, 5);
  }
}

function hat(g: G, look: Look): void {
  if (!look.hat) return;
  const cloth = CLOTH[(look.cloth + 1 + look.hat) % CLOTH.length]!;
  const band = ACCENT[look.accent]!;
  if (look.hat === 5) {
    // A painter's beret, pushed to one side.
    const d = 'M50 68C46 34 96 20 134 30C170 40 166 66 140 66C110 52 78 56 56 76Z';
    path(g, d, cloth); shade(g, d, '#00000033', 108);
    line(g, 'M108 28L112 16', cloth, 6);
    line(g, 'M62 64Q96 44 140 60', band, 4);
    return;
  }
  if (look.female) {
    if (look.hat === 1) {
      const d = 'M52 92C46 40 72 20 102 20S154 40 148 92Q126 66 100 68Q76 68 52 92Z';
      path(g, d, cloth); shade(g, d, '#00000033', 110);
      path(g, 'M57 66Q100 42 143 66L146 76Q100 54 54 76Z', band);
      disc(g, 132, 66, 9, P.gold); disc(g, 132, 66, 4, P.burgundy);
    } else if (look.hat === 2) {
      // A wide brim with a long feather.
      path(g, 'M142 50C158 14 190 6 196 2C186 22 178 48 150 60Z', band);
      line(g, 'M146 56Q166 34 192 6', '#00000040', 2);
      path(g, 'M16 78C40 46 160 30 188 56C168 78 130 66 100 70S40 92 16 78Z', cloth);
      const d = 'M60 62C62 30 80 22 100 22S140 32 142 58Q100 48 60 62Z';
      path(g, d, cloth); shade(g, d, '#00000033', 108);
      line(g, 'M62 58Q100 44 141 55', band, 8);
    } else if (look.hat === 3) {
      const d = 'M54 84C44 36 74 24 104 26C138 24 156 48 146 84Q124 60 100 62Q74 60 54 84Z';
      path(g, d, cloth); shade(g, d, '#00000033', 112);
      for (const q of ['M58 66Q90 32 140 50', 'M70 72Q102 46 148 68', 'M56 56Q76 30 116 30']) line(g, q, '#00000033', 4);
      path(g, 'M100 44L110 58L100 72L90 58Z', P.gold);
      disc(g, 100, 58, 4, P.red);
    } else {
      path(g, 'M50 72C58 36 90 22 122 28S164 56 150 66Q108 46 50 72Z', cloth);
      line(g, 'M110 30L118 14', cloth, 6);
      disc(g, 68, 64, 8, band); disc(g, 68, 64, 3, P.cream);
    }
    return;
  }
  if (look.hat === 1) {
    const d = 'M66 72C62 34 76 28 86 32Q100 40 114 32C124 28 138 34 134 72Z';
    path(g, d, cloth); shade(g, d, '#00000033', 106);
    path(g, 'M65 60H135L136 72H64Z', band === P.cream ? P.ink : band);
    path(g, 'M38 76C60 62 150 58 166 72C150 84 60 84 38 76Z', cloth);
    line(g, 'M44 76Q100 68 160 72', '#ffffff30', 2.5);
  } else if (look.hat === 2) {
    const d = 'M66 72L62 6Q100 -2 138 6L134 72Z';
    path(g, d, P.ink); shade(g, d, '#00000055', 110);
    path(g, 'M64 54H136L135 68H65Z', band);
    line(g, 'M72 12L75 50', '#ffffff30', 5);
    path(g, 'M46 74Q100 60 154 74Q100 86 46 74Z', P.ink);
  } else if (look.hat === 3) {
    const d = 'M62 72C60 22 140 22 138 72Z';
    path(g, d, cloth); shade(g, d, '#00000033', 108);
    path(g, 'M62 62H138V72H62Z', P.ink);
    path(g, 'M46 74C50 64 70 72 100 70S150 64 154 74C140 84 60 84 46 74Z', cloth);
    line(g, 'M76 44Q84 32 96 32', '#ffffff40', 4);
  } else {
    // A peaked cap with a badge.
    path(g, 'M50 50C66 22 134 22 150 50L136 68H64Z', P.midnight);
    path(g, 'M62 60H138V74H62Z', P.burgundy);
    path(g, 'M58 72Q100 64 142 72Q134 88 100 86T58 72Z', P.ink);
    disc(g, 100, 66, 8, P.gold); disc(g, 100, 66, 3.5, P.burgundy);
    line(g, 'M66 73Q100 68 134 73', P.brass, 3);
  }
}

function spectacles(g: G, look: Look): void {
  if (look.eyes === 1) {
    g.beginPath(); g.arc(121, 100, 17, 0, Math.PI * 2); g.strokeStyle = P.gold; g.lineWidth = 3.5; g.stroke();
    line(g, 'M136 108Q152 140 136 178', P.ink, 1.6);
    line(g, 'M112 92L118 87', '#ffffffaa', 3);
  } else if (look.eyes === 2) {
    for (const x of [79, 121]) {
      disc(g, x, 101, 17, '#cfe3e322');
      g.beginPath(); g.arc(x, 101, 17, 0, Math.PI * 2); g.strokeStyle = P.ink; g.lineWidth = 3.5; g.stroke();
      line(g, `M${x - 9} 93L${x - 3} 88`, '#ffffffaa', 3);
    }
    line(g, 'M96 99Q100 95 104 99M62 99L57 96M138 99L143 96', P.ink, 3);
  } else if (look.eyes === 3) {
    for (const x of [81, 119]) {
      g.beginPath(); g.ellipse(x, 101, 14, 10, 0, 0, Math.PI * 2); g.strokeStyle = P.brass; g.lineWidth = 3; g.stroke();
    }
    line(g, 'M95 98Q100 90 105 98M133 103Q146 130 140 170', P.brass, 2);
  }
}

/** Draws one bust into the box (0,0)-(200,240). */
export function drawBust(g: G, look: Look, mood: Mood = 'calm'): void {
  const skin = SKIN[look.skin]!;
  const turn = look.turn;
  g.save();
  // Room above the head for tall hats.
  g.translate(7, 14);
  g.scale(0.93, 0.945);
  g.translate(0, -1);
  // The head leans a little the way it looks.
  const lean = (): void => { g.translate(100, 170); g.rotate(turn * 0.055); g.translate(-100, -170); };
  g.save(); lean(); hairBack(g, look); g.restore();
  body(g, look);
  g.save();
  lean();
  // Ears and earrings; the far ear of a turned head is out of sight.
  if (turn >= 0) disc(g, 60, 108, 10, skin[0]);
  if (turn <= 0) disc(g, 140, 108, 10, skin[1]);
  const face = FACES[look.face]!;
  path(g, face, skin[0]);
  // The shadow side follows the turn.
  shade(g, face, skin[1], turn > 0 ? 126 : turn < 0 ? 96 : 110);
  g.save();
  g.translate(turn * 9, 0);
  if (look.female || look.age === 0) { disc(g, 74, 122, look.female ? 10 : 7, '#c4503f2e'); disc(g, 126, 122, look.female ? 10 : 7, '#c4503f26'); }
  age(g, look);
  beard(g, look);
  nose(g, look, skin);
  eyes(g, look, mood);
  mouth(g, look, mood, skin);
  spectacles(g, look);
  g.restore();
  hairFront(g, look);
  hat(g, look);
  veil(g, look);
  if (look.female && look.hairStyle >= 2) {
    if (turn >= 0) { disc(g, 58, 124, 4.5, P.gold); disc(g, 58, 134, 3.2, P.cream); }
    if (turn <= 0) { disc(g, 142, 124, 4.5, P.brass); disc(g, 142, 134, 3.2, P.paper); }
  }
  g.restore();
  prop(g, look);
  if (mood === 'nervous') {
    path(g, 'M146 66Q158 84 150 90Q140 94 140 84Q140 78 146 66Z', '#bfe0ea');
    line(g, 'M144 82Q144 87 148 87', '#fff', 2);
    line(g, 'M42 84L30 78M40 100H28M160 108L172 112', P.burgundy, 4);
  }
  g.restore();
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * A bust on a transparent canvas `w` device pixels wide, with a flat offset shadow and print grain.
 * Cached, so that the same face is drawn once per size.
 */
export function bust(look: Look, mood: Mood, w: number): HTMLCanvasElement {
  const width = Math.max(8, Math.round(w));
  const key = `${width}|${mood}|${Object.values(look).join(',')}`;
  let c = cache.get(key);
  if (c) return c;
  const s = width / BUST_W, h = Math.round(BUST_H * s);
  const [figure, fg] = canvasOf(width, h);
  fg.scale(s, s);
  drawBust(fg, look, mood);
  addGrain(fg, width, h);
  const [out, g] = canvasOf(width + Math.round(8 * s), h);
  const [shadow, sg] = canvasOf(width, h);
  sg.drawImage(figure, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = 'rgba(34,20,32,.28)';
  sg.fillRect(0, 0, width, h);
  g.drawImage(shadow, Math.round(8 * s), Math.round(3 * s));
  g.drawImage(figure, 0, 0);
  c = out;
  if (cache.size > 160) cache.clear();
  cache.set(key, c);
  return c;
}

/** A bust inside an arched poster frame with a sunburst, for cards. `size` is the width in device pixels. */
export function medallion(look: Look, mood: Mood, size: number): HTMLCanvasElement {
  const w = Math.max(16, Math.round(size)), h = Math.round(w * 1.2);
  const [c, g] = canvasOf(w, h);
  const s = w / 200;
  g.scale(s, s);
  const arch = 'M6 240V100C6 48 48 6 100 6S194 48 194 100V240Z';
  g.save();
  g.clip(new Path2D(arch));
  const caught = mood === 'caught';
  const back = [P.sage, P.blush, P.dusk, P.brass, P.moss][look.accent]!;
  g.fillStyle = wash(g, 0, 0, 0, 240, caught ? P.red : back, caught ? P.wine : P.midnight);
  g.fillRect(0, 0, 200, 240);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i + 0.25) * Math.PI / 9, b = a + Math.PI / 20;
    poly(g, [100, 120, 100 + Math.cos(a) * 240, 120 + Math.sin(a) * 240, 100 + Math.cos(b) * 240, 120 + Math.sin(b) * 240], '#f3e6cc30');
  }
  disc(g, 100, 108, 72, '#f3e6cc26');
  g.drawImage(bust(look, mood, w), 0, 0, w / s + 8, 240);
  g.restore();
  line(g, arch, P.brass, 8);
  line(g, 'M16 240V102C16 54 54 16 100 16S184 54 184 102V240', '#f3e6cc88', 2.5);
  addGrain(g, w, h, 0.7);
  return c;
}
