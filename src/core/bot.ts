// Bots that only use what they have learned, plus a shortcut that plays a proof (for tests and sample runs).
import { encode } from './replay';
import { ACCUSE, ASK, GO, MARK, NOTICE, SEARCH, act, cost, createRun, markable, timeLeft, type Action, type Mode, type Run } from './run';
import { int, type Rng } from './rng';
import { contradicts, hypotheses, survivors } from './solver';

export type Skill = 'weak' | 'average' | 'good';

/** The next action that brings fact `id` to light. */
export function towards(run: Run, id: number): Action | null {
  const c = run.case;
  for (let p = 0; p < c.cast.length; p++) {
    const slot = c.alibi[p]!.indexOf(id);
    if (slot < 0 && c.notice[p] !== id) continue;
    if (c.seat[p] !== run.here) return [GO, c.seat[p]!];
    return slot >= 0 ? [ASK, p, slot] : [NOTICE, p];
  }
  const place = c.search.findIndex((ids) => ids.includes(id));
  if (place < 0) return null;
  return place === run.here ? [SEARCH] : [GO, place];
}

/** Every action that could teach something now, with walking where needed. */
function options(run: Run): { id: number; place: number; search: boolean }[] {
  const c = run.case;
  const out: { id: number; place: number; search: boolean }[] = [];
  for (let p = 0; p < c.cast.length; p++) {
    for (const id of [...c.alibi[p]!, c.notice[p]!]) if (!run.known.includes(id)) out.push({ id, place: c.seat[p]!, search: false });
  }
  for (const place of c.places) if (!run.searched.includes(place)) out.push({ id: c.search[place]![0] ?? -1 - place, place, search: true });
  return out;
}

/**
 * weak: asks at random. average: works through the carriage it is in before moving on.
 * good: searches first, then asks about the moments and people that are still open.
 * All accuse as soon as their facts allow only one answer, or guess when the night is over.
 */
export function step(run: Run, skill: Skill, r: Rng): Action {
  const c = run.case;
  const open = survivors(c, run.known, hypotheses(c));
  const guess = open[int(r, open.length)]!;
  if (open.length === 1) return [ACCUSE, guess.who, guess.place, guess.slot];
  if (skill !== 'weak') {
    for (const a of run.known) {
      for (const b of run.known) {
        if (timeLeft(run) > 0 && run.finds.length < 2 && markable(run, a, b) && contradicts(c, a, b)) return [MARK, a, b];
      }
    }
  }
  const all = options(run);
  let choice = all.length ? all[int(r, all.length)]! : null;
  if (skill !== 'weak' && all.length) {
    const near = (o: { place: number }): number => Math.abs(o.place - run.here);
    const worth = (o: (typeof all)[number]): number => {
      let v = -near(o) * 3 + int(r, 3);
      if (skill === 'average') return v + (o.search ? 4 : 0);
      if (o.search) return v + 14 - (open.every((h) => h.place === open[0]!.place) ? 14 : 0);
      const f = c.facts[o.id]!;
      // A thinking player asks about moments that are still possible, of people still under suspicion.
      if ('slot' in f) v += open.filter((h) => h.slot === f.slot).length / open.length * 12;
      if (f.kind === 'alibi') v += open.filter((h) => h.who === f.by).length / open.length * 8 + 2;
      return v;
    };
    let best = -Infinity;
    for (const o of all) {
      const v = worth(o);
      if (v > best) { best = v; choice = o; }
    }
  }
  if (choice) {
    const a: Action = choice.search ? (choice.place === run.here ? [SEARCH] : [GO, choice.place]) : towards(run, choice.id)!;
    const spend = cost(run, a);
    if (spend <= timeLeft(run)) return a;
  }
  return [ACCUSE, guess.who, guess.place, guess.slot];
}

/** Asks exactly the facts of the proof and accuses; the shortest honest night. */
export function solveStep(run: Run): Action {
  const c = run.case;
  const missing = c.proof.filter((id) => !run.known.includes(id));
  if (missing.length) {
    missing.sort((a, b) => distance(run, a) - distance(run, b));
    return towards(run, missing[0]!)!;
  }
  return [ACCUSE, c.solution.who, c.solution.place, c.solution.slot];
}

function distance(run: Run, id: number): number {
  const a = towards(run, id);
  return a && a[0] === GO ? Math.abs(a[1] - run.here) : 0;
}

export function wrongAccusation(run: Run): Action {
  const s = run.case.solution;
  return [ACCUSE, (s.who + 1) % run.case.cast.length, s.place, s.slot];
}

/** Finishes a run: solves (up to `cases` in a row), then in endless mode accuses the wrong passenger. */
export function finish(run: Run, cases = 2): Action[] {
  const done: Action[] = [];
  const solvedAtStart = run.solved;
  while (!run.over) {
    let a = solveStep(run);
    if (a[0] === ACCUSE && run.mode === 'endless' && run.solved - solvedAtStart >= cases) a = wrongAccusation(run);
    if (!act(run, a)) a = wrongAccusation(run), act(run, a);
    done.push(a);
  }
  return done;
}

export function playBot(mode: string, seed: number): { score: number; data: Uint8Array } {
  const run = createRun(mode as Mode, seed);
  const actions = finish(run);
  return { score: run.score, data: encode(actions) };
}
