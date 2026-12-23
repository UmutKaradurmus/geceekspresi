// The rules of deduction, and nothing else:
//  1. Everything said or found is true, except that the thief lies about where they were at the moment of the theft.
//  2. The thief was alone in the carriage with the stolen thing at that moment.
// A hypothesis is (thief, moment, carriage). It survives when some arrangement of passengers satisfies all facts.
// Facts only ever narrow "who may have been where", so this check is exact, not heuristic.
//
// Moments are independent of each other once the hypothesis is fixed, so each is worked out on its own:
// a carriage set is a bit mask, and one pass over the facts of a moment answers every thief and carriage at once.
import type { Case, Hypothesis } from './types';

export type CaseShape = Pick<Case, 'cast' | 'places' | 'times' | 'facts'>;

export function hypotheses(c: CaseShape): Hypothesis[] {
  const out: Hypothesis[] = [];
  for (let who = 0; who < c.cast.length; who++) {
    for (let slot = 0; slot < c.times.length; slot++) {
      for (const place of c.places) out.push({ who, slot, place });
    }
  }
  return out;
}

/** Facts sorted by moment; the rest narrow the answer directly. */
interface Table {
  moment: number[][];
  /** Allowed thieves, moments and carriages as bit masks. */
  who: number;
  slot: number;
  place: number;
}

const bySlot: number[][] = [[], [], [], [], [], [], [], []];

function sort(c: CaseShape, ids: readonly number[]): Table {
  const slots = c.times.length;
  for (let s = 0; s < slots; s++) bySlot[s]!.length = 0;
  let who = (1 << c.cast.length) - 1, slot = (1 << slots) - 1, place = 0;
  for (const p of c.places) place |= 1 << p;
  for (const id of ids) {
    const f = c.facts[id]!;
    switch (f.kind) {
      // Still there during a moment: the theft came later. Already gone during it: the theft came earlier.
      case 'there': slot &= ~((2 << f.slot) - 1); break;
      case 'gone': slot &= (1 << f.slot) - 1; break;
      case 'scene': place &= 1 << f.place; break;
      case 'trace': {
        let match = 0;
        c.cast.forEach((p, i) => { if ((f.cat === 0 ? p.scent : p.smoke) === f.value) match |= 1 << i; });
        who &= match;
        break;
      }
      default: bySlot[f.slot]!.push(id);
    }
  }
  return { moment: bySlot, who, slot, place };
}

const domain = new Int32Array(8);

/**
 * Where each passenger may have been at one moment, into `domain`. The alibi of `liar` is left out;
 * the return value is the carriage it claims (as a mask), or -1 when somebody has nowhere left to be.
 */
function narrow(c: CaseShape, ids: readonly number[], liar: number): number {
  const n = c.cast.length;
  let all = 0;
  for (const p of c.places) all |= 1 << p;
  for (let p = 0; p < n; p++) domain[p] = all;
  let claimed = 0;
  for (let i = 0; i < ids.length; i++) {
    const f = c.facts[ids[i]!]!;
    if (f.kind === 'alibi') {
      const bit = 1 << f.place;
      if (f.by === liar) { claimed = bit; continue; }
      for (let p = 0; p < n; p++) domain[p]! &= p === f.by || f.mates & 1 << p ? bit : ~bit;
    } else if (f.kind === 'empty') {
      for (let p = 0; p < n; p++) domain[p]! &= ~(1 << f.place);
    } else if (f.kind === 'saw') domain[f.who]! &= 1 << f.place;
  }
  for (let p = 0; p < n; p++) if (domain[p] === 0) return -1;
  return claimed;
}

/** Whether a moment without the theft holds together. */
function quiet(c: CaseShape, ids: readonly number[]): boolean {
  if (narrow(c, ids, -1) < 0) return false;
  for (let i = 0; i < ids.length; i++) {
    const f = c.facts[ids[i]!]!;
    if (f.kind !== 'hat') continue;
    let possible = false;
    for (let p = 0; p < c.cast.length; p++) if (c.cast[p]!.look.hat > 0 && domain[p]! & 1 << f.place) possible = true;
    if (!possible) return false;
  }
  return true;
}

/** The carriages where `who` may have stolen at this moment, as a mask. */
function thefts(c: CaseShape, ids: readonly number[], who: number): number {
  const claimed = narrow(c, ids, who);
  if (claimed < 0) return 0;
  const n = c.cast.length;
  // Not where the thief says, and nowhere that somebody else is bound to have been.
  let places = domain[who]! & ~claimed;
  for (let p = 0; p < n; p++) if (p !== who && (domain[p]! & (domain[p]! - 1)) === 0) places &= ~domain[p]!;
  // The generator never makes two hat sightings for one moment, which keeps this exact.
  for (let i = 0; i < ids.length; i++) {
    const f = c.facts[ids[i]!]!;
    if (f.kind !== 'hat') continue;
    const bit = 1 << f.place;
    let valid = 0;
    for (let p = 0; p < n; p++) {
      if (c.cast[p]!.look.hat === 0 || !(domain[p]! & bit)) continue;
      // The thief under the hat stole there; anybody else under it means the theft was elsewhere.
      valid |= p === who ? bit : ~bit;
    }
    places &= valid;
  }
  return places;
}

/** How many hypotheses survive, counting no further than `limit`. */
function count(c: CaseShape, ids: readonly number[], limit: number): number {
  const t = sort(c, ids);
  if (!t.who || !t.slot || !t.place) return 0;
  const slots = c.times.length;
  // A theft moment needs every other moment to hold together on its own.
  let broken = 0, brokenAt = -1;
  for (let s = 0; s < slots; s++) if (!quiet(c, t.moment[s]!)) { broken++; brokenAt = s; }
  if (broken > 1) return 0;
  let found = 0;
  for (let s = 0; s < slots; s++) {
    if (!(t.slot & 1 << s) || (broken && s !== brokenAt)) continue;
    for (let who = 0; who < c.cast.length; who++) {
      if (!(t.who & 1 << who)) continue;
      for (let places = thefts(c, t.moment[s]!, who) & t.place; places; places &= places - 1) {
        if (++found >= limit) return found;
      }
    }
  }
  return found;
}

/**
 * Whether all of `ids` can be true together, under hypothesis h or (h = null) with everyone honest.
 */
export function consistent(c: CaseShape, ids: readonly number[], h: Hypothesis | null): boolean {
  const t = sort(c, ids);
  if (h && !(t.who & 1 << h.who && t.slot & 1 << h.slot && t.place & 1 << h.place)) return false;
  for (let s = 0; s < c.times.length; s++) {
    if (h && s === h.slot) {
      if (!(thefts(c, t.moment[s]!, h.who) & 1 << h.place)) return false;
    } else if (!quiet(c, t.moment[s]!)) return false;
  }
  return true;
}

export function survivors(c: CaseShape, ids: readonly number[], from: readonly Hypothesis[] = hypotheses(c)): Hypothesis[] {
  return from.filter((h) => consistent(c, ids, h));
}

export function settles(c: CaseShape, ids: readonly number[]): boolean {
  return count(c, ids, 2) === 1;
}

/** Removes facts while the case stays settled; what remains cannot lose any member. */
export function prune(c: CaseShape, ids: readonly number[]): number[] {
  const kept = [...ids];
  for (let i = kept.length - 1; i >= 0; i--) {
    const [id] = kept.splice(i, 1);
    if (!settles(c, kept)) kept.splice(i, 0, id!);
  }
  return kept;
}

/** True when no set of fewer than `size` facts out of `ids` settles the case. Exhaustive: keep `size` small. */
export function needsAtLeast(c: CaseShape, ids: readonly number[], size: number): boolean {
  const chosen: number[] = [];
  const found = (from: number, left: number): boolean => {
    if (left === 0) return settles(c, chosen);
    for (let i = from; i <= ids.length - left; i++) {
      chosen.push(ids[i]!);
      const hit = found(i + 1, left - 1);
      chosen.pop();
      if (hit) return true;
    }
    return false;
  };
  return !found(0, size - 1);
}

/** Two statements that cannot both be true: one of them is the lie. */
export function contradicts(c: CaseShape, a: number, b: number): boolean {
  return a !== b && !consistent(c, [a, b], null);
}
