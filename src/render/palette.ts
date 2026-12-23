/** The colours of a 1930s railway poster. Nothing in the game uses a colour that is not here or mixed from these. */
export const P = {
  cream: '#f3e6cc', paper: '#ead9b8', ink: '#22202b',
  burgundy: '#7d1f2e', wine: '#5a1523', red: '#a9372f',
  midnight: '#1c2f4a', navy: '#122038', dusk: '#38547a',
  brass: '#c9973f', gold: '#e6bd68', amber: '#f4d58e',
  sage: '#7f9a86', moss: '#4f6a5c', blush: '#dfa68a',
  wood: '#8a4b2c', umber: '#5b2f1f',
} as const;

export function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

let grain: HTMLCanvasElement | null = null;

/** Print grain: a fixed speckle, laid over the finished layers. */
export function addGrain(g: CanvasRenderingContext2D, w: number, h: number, strength = 1): void {
  if (!grain) {
    const [c, gg] = canvasOf(192, 192);
    const img = gg.createImageData(192, 192);
    let s = 7;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (Math.imul(s, 48271) + 12345) >>> 0;
      const v = (s >>> 16) & 255;
      const light = v > 127;
      img.data[i] = light ? 255 : 40;
      img.data[i + 1] = light ? 244 : 24;
      img.data[i + 2] = light ? 214 : 30;
      img.data[i + 3] = Math.floor(Math.abs(v - 127) / 127 * 24);
    }
    gg.putImageData(img, 0, 0);
    grain = c;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = strength;
  g.fillStyle = g.createPattern(grain, 'repeat')!;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** An airbrushed two-stop gradient. */
export function wash(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: string, b: string): CanvasGradient {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, a);
  grad.addColorStop(1, b);
  return grad;
}

export function poly(g: CanvasRenderingContext2D, pts: readonly number[], fill: string | CanvasGradient): void {
  g.beginPath();
  g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

export function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

export function path(g: CanvasRenderingContext2D, d: string, fill: string | CanvasGradient): void {
  g.fillStyle = fill;
  g.fill(new Path2D(d));
}

export function line(g: CanvasRenderingContext2D, d: string, stroke: string, width: number): void {
  g.strokeStyle = stroke;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(new Path2D(d));
}
