// A run: one case (daily, tutorial) or a line of cases (endless). Only actions change it.
import { generate, mixSeed } from './generate';
import { contradicts } from './solver';
import { ASK_COST, MINUTES, SEARCH_COST, WALK_COST, WRONG_COST, type Case } from './types';

export type Mode = 'endless' | 'daily' | 'tutorial';
export const MAX_CASES = 20;
/** Contradictions that are rewarded per case. */
export const MAX_FINDS = 2;
export const FIND_POINTS = 150;
export const SOLVE_POINTS = 1000;
export const MINUTE_POINTS = 4;

export const GO = 1, ASK = 2, NOTICE = 3, SEARCH = 4, MARK = 5, ACCUSE = 6;
export type Action =
  | [typeof GO, number]
  | [typeof ASK, number, number]
  | [typeof NOTICE, number]
  | [typeof SEARCH]
  | [typeof MARK, number, number]
  | [typeof ACCUSE, number, number, number];
export const ARITY = [0, 1, 2, 1, 0, 2, 3] as const;

export interface CaseEnd {
  case: Case;
  solved: boolean;
  /** What the player accused. */
  who: number;
  place: number;
  slot: number;
  left: number;
  finds: number;
  points: number;
  /** Fact ids the player had heard. */
  known: number[];
}

export interface Run {
  mode: Mode;
  seed: number;
  /** Index of the current case. */
  index: number;
  case: Case;
  /** Minutes used since 23.00. */
  used: number;
  here: number;
  /** Fact ids in the order they were learned. */
  known: number[];
  searched: number[];
  /** Rewarded contradictions as pairs of fact ids. */
  finds: [number, number][];
  wrong: number;
  score: number;
  solved: number;
  over: boolean;
  /** How the previous case ended. */
  last: CaseEnd | null;
  actions: number;
}

export function caseFor(mode: Mode, seed: number, index: number): Case {
  if (mode === 'tutorial') return generate(TUTORIAL_SEED, 0);
  if (mode === 'daily') return generate(seed, 3);
  return generate(mixSeed(seed, index), index + 1);
}
export const TUTORIAL_SEED = 1934;

function open(run: Run): void {
  run.case = caseFor(run.mode, run.seed, run.index);
  run.used = 0;
  run.here = run.case.start;
  run.known = [];
  run.searched = [];
  run.finds = [];
  run.wrong = 0;
}

export function createRun(mode: Mode, seed: number): Run {
  const run = { mode, seed: seed >>> 0, index: 0, score: 0, solved: 0, over: false, last: null, actions: 0 } as unknown as Run;
  open(run);
  return run;
}

export function cost(run: Run, a: Action): number {
  switch (a[0]) {
    case GO: return Math.abs(a[1] - run.here) * WALK_COST;
    case ASK: case NOTICE: return ASK_COST;
    case SEARCH: return SEARCH_COST;
    default: return 0;
  }
}

export const timeLeft = (run: Run): number => MINUTES - run.used;

const isIndex = (v: number, n: number): boolean => Number.isInteger(v) && v >= 0 && v < n;

/** Whether two learned facts may be marked: both testimony, not yet marked. */
export function markable(run: Run, a: number, b: number): boolean {
  const { facts } = run.case;
  if (a === b || !run.known.includes(a) || !run.known.includes(b)) return false;
  if (facts[a]!.by < 0 && facts[b]!.by < 0) return false;
  return !run.finds.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export interface Outcome {
  /** Facts learned by this action. */
  learned: number[];
  /** MARK: whether the two really exclude each other. */
  right?: boolean;
  /** ACCUSE: how the case ended. */
  end?: CaseEnd;
}

/** Performs an action, or returns null when it is not possible now. */
export function act(run: Run, a: Action): Outcome | null {
  if (run.over) return null;
  const c = run.case;
  const spent = cost(run, a);
  if (spent > timeLeft(run)) return null;
  const learned: number[] = [];
  const learn = (id: number): void => { if (!run.known.includes(id)) { run.known.push(id); learned.push(id); } };
  let outcome: Outcome = { learned };

  switch (a[0]) {
    case GO:
      if (!c.places.includes(a[1]) || a[1] === run.here) return null;
      run.here = a[1];
      break;
    case ASK: case NOTICE: {
      const p = a[1];
      if (!isIndex(p, c.cast.length) || c.seat[p] !== run.here) return null;
      if (a[0] === ASK && !isIndex(a[2], c.times.length)) return null;
      const id = a[0] === ASK ? c.alibi[p]![a[2]]! : c.notice[p]!;
      if (run.known.includes(id)) return null;
      learn(id);
      break;
    }
    case SEARCH:
      if (run.searched.includes(run.here)) return null;
      run.searched.push(run.here);
      for (const id of c.search[run.here]!) learn(id);
      break;
    case MARK: {
      const [, x, y] = a;
      // Refused before the pair is looked at: a refusal must never tell whether it was right.
      if (timeLeft(run) <= 0 || run.finds.length >= MAX_FINDS || !markable(run, x, y)) return null;
      const right = contradicts(c, x, y);
      if (right) {
        run.finds.push([x, y]);
        // The one marked second is flustered (whoever is lying) and lets one more thing slip.
        const speaker = c.facts[y]!.by >= 0 ? c.facts[y]!.by : c.facts[x]!.by;
        const own = c.bonus[speaker]!;
        const extra = own >= 0 && !run.known.includes(own) ? own : c.bonus.find((id) => id >= 0 && !run.known.includes(id));
        if (extra !== undefined) learn(extra);
      } else {
        // A wrong hunch costs time, but never more than is left.
        run.used = Math.min(MINUTES, run.used + WRONG_COST);
        run.wrong++;
      }
      outcome = { learned, right };
      break;
    }
    case ACCUSE: {
      const [, who, place, slot] = a;
      if (!isIndex(who, c.cast.length) || !c.places.includes(place) || !isIndex(slot, c.times.length)) return null;
      outcome = { learned, end: close(run, who, place, slot) };
      break;
    }
    default: return null;
  }
  run.used += spent;
  run.actions++;
  return outcome;
}

function close(run: Run, who: number, place: number, slot: number): CaseEnd {
  const c = run.case, s = c.solution;
  const solved = s.who === who && s.place === place && s.slot === slot;
  const finds = run.finds.length;
  const points = finds * FIND_POINTS
    + (solved ? SOLVE_POINTS + Math.min(run.index, 10) * 100 + timeLeft(run) * MINUTE_POINTS : 0);
  const end: CaseEnd = { case: c, solved, who, place, slot, left: timeLeft(run), finds, points, known: [...run.known] };
  run.score += points;
  if (solved) run.solved++;
  run.last = end;
  if (solved && run.mode === 'endless' && run.index + 1 < MAX_CASES) {
    run.index++;
    open(run);
    // open() resets the clock; act() then adds the accusation's zero cost.
  } else run.over = true;
  return end;
}
