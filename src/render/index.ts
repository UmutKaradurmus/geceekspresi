// One canvas behind the whole interface: either a full-screen poster, or a carriage inside the stage rectangle.
import { makeCarriage, type Carriage, type Rect, type Sitter } from './carriage';
import { canvasOf, addGrain, P } from './palette';
import { makePoster, type Poster, type PosterKind } from './poster';

export { seats, type Rect, type Sitter } from './carriage';
export { bust, medallion, type Mood } from './portrait';

export type Picture =
  | { kind: PosterKind }
  | { kind: 'car'; place: number; stage: Rect; sitters: Sitter[] };

export interface Renderer {
  resize(w: number, h: number, dpr: number): void;
  setReducedMotion(on: boolean): void;
  render(picture: Picture, dt: number): void;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const g = canvas.getContext('2d', { alpha: false });
  if (!g) return null;
  let w = 1, h = 1, dpr = 1;
  let t = 0;
  let still = false;
  let posters = new Map<string, Poster>();
  let cars = new Map<string, Carriage>();
  let paper: HTMLCanvasElement | null = null;
  /** Seconds left of the slide when another carriage comes into view. */
  let slide = 0;
  let shownPlace = -1;

  function backdrop(): HTMLCanvasElement {
    if (paper) return paper;
    const [c, p] = canvasOf(w * dpr, h * dpr);
    p.fillStyle = P.cream;
    p.fillRect(0, 0, c.width, c.height);
    addGrain(p, c.width, c.height);
    return paper = c;
  }

  return {
    resize(nw, nh, ratio) {
      dpr = Math.min(2, ratio);
      if (nw === w && nh === h && canvas.width === Math.round(nw * dpr)) return;
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      posters = new Map();
      cars = new Map();
      paper = null;
    },
    setReducedMotion(on) { still = on; },
    render(picture, dt) {
      if (!still) t += dt;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (picture.kind !== 'car') {
        shownPlace = -1;
        let p = posters.get(picture.kind);
        if (!p) posters.set(picture.kind, p = makePoster(picture.kind, w, h, dpr));
        p.draw(g, still ? 4 : t);
        return;
      }
      const { stage, place, sitters } = picture;
      g.drawImage(backdrop(), 0, 0, w, h);
      if (stage.w < 40 || stage.h < 40) return;
      const key = `${place}:${Math.round(stage.w)}x${Math.round(stage.h)}:${sitters.length}`;
      let car = cars.get(key);
      if (!car) {
        if (cars.size > 12) cars = new Map();
        cars.set(key, car = makeCarriage(place, Math.round(stage.w), Math.round(stage.h), dpr, sitters.length));
      }
      if (shownPlace !== place) {
        slide = shownPlace < 0 || still ? 0 : 0.28;
        shownPlace = place;
      }
      slide = Math.max(0, slide - dt);
      g.save();
      g.beginPath();
      g.rect(stage.x, stage.y, stage.w, stage.h);
      g.clip();
      g.translate(stage.x + slide * slide * stage.w * 6, stage.y);
      car.draw(g, t, sitters, dpr);
      g.restore();
    },
  };
}
