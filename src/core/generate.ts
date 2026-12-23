import { chance, createRng, int, next, type Rng } from './rng';
import { contradicts, needsAtLeast, prune, settles } from './solver';
import { ASK_COST, BAGGAGE, BLUE, DINING, GREEN, MINUTES, SALON, SEARCH_COST, WALK_COST, type Case, type Fact, type Look, type Person } from './types';
import { NAMES } from './words';

export const NAME_COUNT = 28;
export const JOB_COUNT = 16;
export const VOICE_COUNT = 6;
export const ITEM_COUNT = 10;
/** Names 0..13 are women, the rest men. */
export const WOMEN = 14;

interface Spec {
  people: number;
  times: number[];
  places: number[];
  /** Innocents sharing the carriage the thief claims: more witnesses make an easier case. */
  witnesses: number[];
  /** No set of fewer facts than this settles the case. */
  floor: number;
  /** The smallest proof found must have at least this many facts. */
  depth: number;
}

const ALL = [BAGGAGE, GREEN, BLUE, SALON, DINING];

export function specFor(level: number): Spec {
  if (level <= 0) return { people: 3, times: [2, 3], places: [BAGGAGE, SALON, DINING], witnesses: [1], floor: 2, depth: 2 };
  if (level === 1) return { people: 5, times: [1, 2, 3], places: ALL, witnesses: [2], floor: 3, depth: 3 };
  if (level === 2) return { people: 6, times: [1, 2, 3], places: ALL, witnesses: [2, 1], floor: 3, depth: 3 };
  if (level <= 4) return { people: 6, times: [0, 1, 2, 3], places: ALL, witnesses: [1, 2], floor: 3, depth: 4 };
  return { people: 6, times: [0, 1, 2, 3], places: ALL, witnesses: [0, 0, 1], floor: 3, depth: level < 9 ? 4 : 5 };
}

export function mixSeed(seed: number, index: number): number {
  let h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ (index + 1), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function pick<T>(r: Rng, list: readonly T[]): T { return list[int(r, list.length)]!; }

function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(r, i + 1);
    const t = list[i]!;
    list[i] = list[j]!;
    list[j] = t;
  }
  return list;
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Sea captains and retired officers were men in 1932. */
const MEN_ONLY = [12, 14];

/** A title fixes or narrows the job; nobody shares one. */
function giveJobs(r: Rng, names: number[]): number[] {
  const out = names.map((n) => NAMES[n]!.job ?? -1);
  const pool = shuffle(r, range(JOB_COUNT));
  // The narrowest choice goes first.
  for (const narrow of [true, false]) {
    names.forEach((n, i) => {
      const allowed = NAMES[n]!.jobs;
      if (out[i]! >= 0 || !allowed === narrow) return;
      out[i] = pool.find((j) => !out.includes(j) && (!allowed || allowed.includes(j)) && (n >= WOMEN || !MEN_ONLY.includes(j)))!;
    });
  }
  return out;
}

/** Which hat somebody of this job wears, when they wear one. */
function hatFor(r: Rng, female: boolean, job: number): number {
  if (job === 10) return 5; // the painter's beret
  if (female) return 1 + int(r, 4);
  if (job === 12 || job === 14) return 4;
  if (job === 9) return 3;
  if (job === 1 || job === 5 || job === 6 || job === 15) return 2;
  return 1;
}

function makeCast(r: Rng, count: number): Person[] {
  const women = count === 3 ? 2 : int(r, 2) + Math.floor(count / 2);
  const names = shuffle(r, [
    ...shuffle(r, range(WOMEN)).slice(0, Math.min(women, count - 2)),
    ...shuffle(r, range(NAME_COUNT - WOMEN).map((i) => i + WOMEN)),
  ].slice(0, count));
  const jobs = giveJobs(r, names);
  const voices = shuffle(r, range(VOICE_COUNT));
  const scents = shuffle(r, range(count).map((i) => i % 3));
  const smokes = shuffle(r, range(count).map((i) => i % 3));
  const hats = shuffle(r, range(count).map((i) => i % 2));
  const cloths = shuffle(r, range(6));
  const faces = shuffle(r, range(6));
  const noses = shuffle(r, range(6));
  const turns = shuffle(r, [-1, -1, 0, 0, 1, 1]);
  return names.map((name, i): Person => {
    const female = name < WOMEN;
    const job = jobs[i]!;
    // Colonels, professors and retired officers have some years behind them.
    const age = Math.max(job === 12 || job === 7 ? 1 : 0, int(r, 3));
    const look: Look = {
      female,
      skin: int(r, 4),
      face: faces[i]!,
      hair: age === 2 ? 4 : int(r, 4),
      hairStyle: int(r, 4),
      hat: hats[i] ? hatFor(r, female, job) : 0,
      eyes: chance(r, age === 2 ? 0.55 : 0.22) ? 1 + int(r, 3) : 0,
      mouth: int(r, 4),
      dress: int(r, 4),
      cloth: cloths[i]!,
      accent: int(r, 5),
      job,
      age,
      nose: noses[i]!,
      eyeShape: int(r, 4),
      turn: turns[i]!,
      shoulders: int(r, 3),
      beard: !female && age > 0 && chance(r, 0.4) ? 1 + int(r, 3) : 0,
      veil: female && hats[i] === 1 && job !== 10 && chance(r, 0.4),
    };
    return { name, job, voice: voices[i]!, scent: scents[i]!, smoke: smokes[i]!, look };
  });
}

/** What it costs to hear the proof and nothing else, walking included. */
export function proofMinutes(c: Pick<Case, 'alibi' | 'notice' | 'search' | 'seat' | 'start' | 'proof'>): number {
  const stops = new Set<number>();
  let spent = 0;
  const searched = new Set<number>();
  for (const id of c.proof) {
    const speaker = c.alibi.findIndex((ids, p) => ids.includes(id) || c.notice[p] === id);
    if (speaker >= 0) {
      stops.add(c.seat[speaker]!);
      spent += ASK_COST;
    } else {
      const place = c.search.findIndex((ids) => ids.includes(id));
      stops.add(place);
      if (!searched.has(place)) spent += SEARCH_COST;
      searched.add(place);
    }
  }
  const lo = Math.min(c.start, ...stops), hi = Math.max(c.start, ...stops);
  return spent + (hi - lo + Math.min(c.start - lo, hi - c.start)) * WALK_COST;
}

/** One try; null when it does not make a fair case. */
function attempt(r: Rng, level: number, spec: Spec): Omit<Case, 'seed'> | null {
  const { people, times, places } = spec;
  const cast = makeCast(r, people);
  const slots = times.length;
  const culprit = int(r, people);
  // The first moment is rarely the theft: the evening should have a "before".
  const theftSlot = slots > 2 ? 1 + int(r, slots - 1) - (chance(r, 0.15) ? 1 : 0) : int(r, slots);
  const theftPlace = pick(r, places);
  const others = places.filter((p) => p !== theftPlace);
  const witnesses = Math.min(pick(r, spec.witnesses), people - 1);
  const claim = pick(r, others);

  const truth: number[][] = [];
  for (let s = 0; s < slots; s++) {
    const row = new Array<number>(people);
    if (s === theftSlot) {
      const rest = shuffle(r, range(people).filter((p) => p !== culprit));
      const elsewhere = others.filter((p) => p !== claim);
      const spots = shuffle(r, [...elsewhere]).slice(0, Math.min(2, elsewhere.length));
      rest.forEach((p, i) => { row[p] = i < witnesses ? claim : pick(r, spots); });
      row[culprit] = theftPlace;
    } else {
      // People gather: two or three carriages are lively at any moment.
      const spots = shuffle(r, [...places]).slice(0, 2 + int(r, 2));
      for (let p = 0; p < people; p++) row[p] = pick(r, spots);
    }
    truth.push(row);
  }

  const facts: Fact[] = [];
  const add = (f: Fact): number => facts.push(f) - 1;
  const matesAt = (s: number, place: number, self: number): number => {
    let mask = 0;
    for (let p = 0; p < people; p++) if (p !== self && truth[s]![p] === place) mask |= 1 << p;
    return mask;
  };

  const alibi = range(people).map((p) => range(slots).map((s) => {
    const place = p === culprit && s === theftSlot ? claim : truth[s]![p]!;
    return add({ kind: 'alibi', by: p, slot: s, place, mates: matesAt(s, place, p) });
  }));

  const emptyAt = (s: number): number[] => places.filter((pl) => !truth[s]!.includes(pl));
  const hatSlots = new Set<number>();

  /** A true observation by `by`, never one that names the thief at the scene. */
  const observe = (by: number, taken: Set<string>): Fact | null => {
    for (let tries = 0; tries < 20; tries++) {
      const slot = int(r, slots);
      if (by === culprit && slot === theftSlot) continue;
      const roll = next(r);
      let f: Fact | null = null;
      if (roll < 0.34) {
        const free = emptyAt(slot).filter((p) => !(slot === theftSlot && p === claim));
        if (free.length) f = { kind: 'empty', by, slot, place: pick(r, free) };
      } else if (roll < 0.66) {
        const who = int(r, people);
        const place = truth[slot]![who]!;
        if (who !== by && !(who === culprit && slot === theftSlot) && truth[slot]![by] !== place) f = { kind: 'saw', by, slot, place, who };
      } else if (roll < 0.78) {
        const hatted = range(people).filter((p) => p !== by && cast[p]!.look.hat > 0 && truth[slot]![p] !== truth[slot]![by]);
        if (hatted.length && !hatSlots.has(slot)) {
          const place = truth[slot]![pick(r, hatted)]!;
          if (!(slot === theftSlot && place === theftPlace)) f = { kind: 'hat', by, slot, place };
        }
      } else if (roll < 0.9) {
        if (slot < theftSlot) f = { kind: 'there', by, slot };
      } else if (slot > theftSlot) f = { kind: 'gone', by, slot };
      if (!f) continue;
      const key = `${f.kind}:${'slot' in f ? f.slot : ''}:${'place' in f ? f.place : ''}:${'who' in f ? f.who : ''}`;
      if (taken.has(key)) continue;
      taken.add(key);
      if (f.kind === 'hat') hatSlots.add(slot);
      return f;
    }
    return null;
  };

  const taken = new Set<string>();
  const notice = new Array<number>(people).fill(-1);
  const order = shuffle(r, range(people));
  // An unwitnessed false alibi can only be broken by somebody who looked into that carriage.
  if (witnesses === 0) {
    const by = order.find((p) => p !== culprit)!;
    taken.add(`empty:${theftSlot}:${claim}:`);
    notice[by] = add({ kind: 'empty', by, slot: theftSlot, place: claim });
  }
  for (const by of order) {
    if (notice[by]! >= 0) continue;
    const f = observe(by, taken);
    if (!f) return null;
    notice[by] = add(f);
  }

  const traceCat = int(r, 2) as 0 | 1;
  const value = traceCat === 0 ? cast[culprit]!.scent : cast[culprit]!.smoke;
  if (cast.filter((p) => (traceCat === 0 ? p.scent : p.smoke) === value).length < 2 && people > 3) return null;
  const search: number[][] = [[], [], [], [], []];
  search[theftPlace] = [add({ kind: 'scene', by: -1, place: theftPlace }), add({ kind: 'trace', by: -1, cat: traceCat, value })];
  // The conductor's notes lie forgotten in another carriage.
  if (level > 0) {
    const where = pick(r, others);
    const late = theftSlot === 0 || (theftSlot < slots - 1 && chance(r, 0.5));
    const slot = late ? theftSlot + 1 + int(r, slots - 1 - theftSlot) : int(r, theftSlot);
    search[where] = [add(late ? { kind: 'gone', by: -1, slot } : { kind: 'there', by: -1, slot })];
  }

  const open = range(facts.length);
  const c = { cast, places, times, facts };
  if (!settles(c, open)) return null;

  // One more thing each passenger could let slip.
  const bonus = range(people).map((p) => {
    const f = observe(p, taken);
    return f ? add(f) : -1;
  });
  if (bonus.filter((id) => id >= 0).length < people - 1) return null;

  // There must be a contradiction to find among the things a player can hear.
  if (!open.some((a) => facts[a]!.kind === 'alibi' && open.some((b) => contradicts(c, a, b)))) return null;

  let proof = prune(c, shuffle(r, [...open]));
  for (let i = 0; i < 3 && proof.length >= spec.depth; i++) {
    const other = prune(c, shuffle(r, [...open]));
    if (other.length < proof.length) proof = other;
  }
  if (proof.length < spec.depth) return null;
  if (!needsAtLeast(c, open, spec.floor)) return null;

  const made = {
    level,
    item: int(r, ITEM_COUNT),
    places,
    times,
    cast,
    truth,
    solution: { who: culprit, slot: theftSlot, place: theftPlace },
    claim,
    facts,
    alibi,
    notice,
    search,
    bonus,
    seat: seats(r, people, places),
    start: places.includes(SALON) ? SALON : places[0]!,
    proof,
  };
  // The shortest honest night must leave at least half of it to spare.
  return proofMinutes(made) <= MINUTES / 2 ? made : null;
}

/** Passengers share out over at least three carriages so that there is something to walk to. */
function seats(r: Rng, people: number, places: number[]): number[] {
  const spots = shuffle(r, [...places]).slice(0, Math.min(places.length, people === 3 ? 2 : 3 + int(r, 2)));
  if (places.includes(SALON) && !spots.includes(SALON)) spots[0] = SALON;
  return shuffle(r, range(people).map((i) => (i < spots.length ? spots[i]! : pick(r, spots))));
}

const cache = new Map<string, Case>();

/** Tries with the level's own demands before they are relaxed, and at most this many after that. */
const ATTEMPTS = 40, SPARE_ATTEMPTS = 400;

/** The same seed and level always give the same case. */
export function generate(seed: number, level: number): Case {
  const key = `${seed}:${level}`;
  let c = cache.get(key);
  if (c) return c;
  const spec = specFor(level);
  const r = createRng(mixSeed(seed, level * 1000));
  let made: Omit<Case, 'seed'> | null = null;
  // A stubborn seed gets a gentler case, so that no seed can cost much time.
  const gentler: Spec = { ...spec, depth: Math.max(2, spec.depth - 1), witnesses: [1, 2] };
  for (let i = 0; !made && i < ATTEMPTS + SPARE_ATTEMPTS; i++) {
    made = attempt(r, level, i < ATTEMPTS ? spec : i < ATTEMPTS * 2 ? gentler : { ...gentler, depth: 2, floor: 2 });
  }
  if (!made) throw new Error(`no case for seed ${seed} at level ${level}`);
  c = { seed, ...made };
  if (cache.size > 40) cache.clear();
  cache.set(key, c);
  return c;
}
