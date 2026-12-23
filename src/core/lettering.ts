// A small hand-drawn deco capital alphabet (SVG path data), so that titles look the same on every device.
// Cap height 0..100, drawn for a round stroke of about 15 units; marks reach to -22 and 110.

const C_BOWL = 'M50 24C46 14 40 8 30 8C16 8 8 20 8 36V64C8 80 16 92 30 92C40 92 46 86 50 76';
const O_BOWL = 'M30 8C16 8 8 20 8 36V64C8 80 16 92 30 92C44 92 52 80 52 64V36C52 20 44 8 30 8Z';
const S_CURVE = 'M48 21C44 12 38 8 30 8C18 8 10 16 10 28C10 52 50 46 50 72C50 84 42 92 30 92C20 92 13 87 9 78';
const U_CUP = 'M10 8V64C10 82 18 92 30 92C42 92 50 82 50 64V8';
const G_BOWL = 'M50 24C46 14 40 8 30 8C16 8 8 20 8 36V64C8 80 16 92 30 92C43 92 51 82 51 68V55H33';
const CEDILLA = 'M31 96Q40 99 34 108H27';
const DOTS = 'M19 -23V-9M41 -23V-9';

const GLYPHS: Record<string, [number, string]> = {
  A: [60, 'M8 92V40C8 20 16 8 30 8S52 20 52 40V92M8 62H52'],
  B: [60, 'M10 8V92H32C58 92 58 47 32 47H10M32 47C54 47 54 8 32 8H10'],
  C: [57, C_BOWL],
  D: [60, 'M10 8V92H24C43 92 52 80 52 62V38C52 20 43 8 24 8Z'],
  E: [52, 'M46 8H10V92H46M10 48H38'],
  F: [50, 'M46 8H10V92M10 49H38'],
  G: [60, G_BOWL],
  H: [60, 'M10 8V92M50 8V92M10 48H50'],
  I: [20, 'M10 8V92'],
  J: [46, 'M36 8V68C36 84 31 92 22 92C15 92 11 87 8 80'],
  K: [58, 'M10 8V92M48 8L11 55M24 41L50 92'],
  L: [48, 'M10 8V92H42'],
  M: [76, 'M10 92V8L38 58L66 8V92'],
  N: [60, 'M10 92V8L50 92V8'],
  O: [60, O_BOWL],
  P: [56, 'M10 92V8H28C56 8 56 54 28 54H10'],
  Q: [60, `${O_BOWL}M34 72L52 94`],
  R: [58, 'M10 92V8H28C56 8 56 52 28 52H10M29 52L50 92'],
  S: [58, S_CURVE],
  T: [54, 'M6 8H48M27 8V92'],
  U: [60, U_CUP],
  V: [58, 'M8 8L29 92L50 8'],
  W: [82, 'M8 8L23 92L41 24L59 92L74 8'],
  X: [58, 'M9 8L49 92M49 8L9 92'],
  Y: [58, 'M8 8L29 50L50 8M29 50V92'],
  Z: [56, 'M9 8H47L9 92H48'],
  'Ç': [57, C_BOWL + CEDILLA],
  'Ş': [58, S_CURVE + CEDILLA],
  'Ğ': [60, `${G_BOWL}M19 -19C22 -9 38 -9 41 -19`],
  'İ': [20, 'M10 8V92M10 -23V-9'],
  'Ñ': [60, 'M10 92V8L50 92V8M16 -13C22 -24 30 -9 44 -20'],
  'É': [52, 'M46 8H10V92H46M10 48H38M24 -8L37 -22'],
  'Ö': [60, O_BOWL + DOTS],
  'Ü': [60, U_CUP + DOTS],
  '0': [56, 'M28 8C15 8 8 22 8 50S15 92 28 92S48 78 48 50S41 8 28 8Z'],
  '1': [38, 'M10 22L26 8V92'],
  '2': [56, 'M10 28C10 3 48 1 48 29C48 48 10 70 10 92H50'],
  '3': [56, 'M10 19C18 3 47 3 47 27C47 42 36 47 24 48C38 47 49 56 49 70C49 96 16 98 8 81'],
  '4': [58, 'M39 92V8L8 68H52'],
  '5': [56, 'M46 8H14L12 46C24 37 49 40 49 65C49 96 16 98 8 82'],
  '6': [56, 'M43 11C20 7 8 34 8 62C8 101 48 101 48 66C48 37 18 37 9 56'],
  '7': [52, 'M8 8H46L20 92'],
  '8': [56, 'M28 8C9 8 9 48 28 48C50 48 50 92 28 92S6 48 28 48C47 48 47 8 28 8Z'],
  '9': [56, 'M13 89C36 93 48 66 48 38C48 -1 8 -1 8 34C8 63 38 63 47 44'],
  '.': [20, 'M10 84V98'],
  ':': [20, 'M10 28V42M10 66V80'],
  '-': [36, 'M7 52H29'],
  '’': [18, 'M10 8L8 22'],
  '!': [20, 'M10 8V64M10 84V98'],
  '?': [50, 'M9 24C11 3 43 3 43 26C43 46 25 46 25 64M25 84V98'],
  ' ': [26, ''],
};

/** Path data with every x shifted; the data uses only absolute M L H V C S Q Z. */
function shift(d: string, dx: number): string {
  let cmd = '';
  let i = 0;
  return d.replace(/([A-Z])|-?\d+/g, (m, c: string | undefined) => {
    if (c) { cmd = c; i = 0; return c; }
    const n = Number(m);
    const isX = cmd === 'H' || (cmd !== 'V' && i % 2 === 0);
    i++;
    return ` ${isX ? n + dx : n}`;
  });
}

/** One path for an upper-case text, and its width. Unknown characters are skipped. */
export function lettering(text: string, gap = 11): { d: string; width: number } {
  let x = 0;
  let d = '';
  for (const ch of text) {
    const g = GLYPHS[ch === '\'' ? '’' : ch];
    if (!g) continue;
    d += shift(g[1], x);
    x += g[0] + gap;
  }
  return { d, width: Math.max(0, x - gap) };
}
