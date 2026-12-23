import { describe, expect, it } from 'vitest';
import { generate, proofMinutes, specFor, WOMEN } from '../../src/core/generate';
import { contradicts, needsAtLeast, settles, survivors } from '../../src/core/solver';
import type { Case, Hypothesis } from '../../src/core/types';
import { NAMES } from '../../src/core/words';
import { MINUTES } from '../../src/core/types';

/** The facts a player can actually collect (not the contradiction bonuses). */
const open = (c: Case): number[] => [...c.alibi.flat(), ...c.notice, ...c.search.flat()];

/**
 * A second opinion that shares no code with the solver: tries every arrangement of passengers, moment by moment,
 * and checks each statement literally.
 */
function bruteForce(c: Case, ids: number[]): Hypothesis[] {
  const n = c.cast.length, out: Hypothesis[] = [];
  const arrangements: number[][] = [];
  const build = (row: number[]): void => {
    if (row.length === n) { arrangements.push([...row]); return; }
    for (const p of c.places) { row.push(p); build(row); row.pop(); }
  };
  build([]);
  const facts = ids.map((id) => c.facts[id]!);
  const bySlot = c.times.map((_, s) => facts.filter((f) => 'slot' in f && f.slot === s));
  /** Arrangements that fit a moment with no theft in it: independent of the hypothesis, apart from the lie. */
  const fits = (row: number[], s: number, h: Hypothesis): boolean => bySlot[s]!.every((f) => {
    switch (f.kind) {
      case 'alibi': {
        if (f.by === h.who && s === h.slot) return row[f.by] !== f.place;
        return row[f.by] === f.place && row.every((place, p) => p === f.by || (place === f.place) === !!(f.mates & 1 << p));
      }
      case 'empty': return !row.includes(f.place);
      case 'saw': return row[f.who] === f.place;
      case 'hat': return row.some((place, p) => place === f.place && c.cast[p]!.look.hat > 0);
      default: return true;
    }
  });
  const plain = new Map<string, boolean>();
  for (let who = 0; who < n; who++) {
    for (let slot = 0; slot < c.times.length; slot++) {
      for (const place of c.places) {
        const h = { who, slot, place };
        const global = facts.every((f) => (f.kind === 'there' ? h.slot > f.slot : f.kind === 'gone' ? h.slot <= f.slot
          : f.kind === 'scene' ? h.place === f.place : f.kind === 'trace' ? (f.cat === 0 ? c.cast[who]!.scent : c.cast[who]!.smoke) === f.value : true));
        if (!global) continue;
        const ok = c.times.every((_, s) => {
          if (s === slot) return arrangements.some((row) => row[who] === place && row.filter((x) => x === place).length === 1 && fits(row, s, h));
          const key = `${s}`;
          let v = plain.get(key);
          if (v === undefined) plain.set(key, v = arrangements.some((row) => fits(row, s, h)));
          return v;
        });
        if (ok) out.push(h);
      }
    }
  }
  return out;
}

describe('generated cases', () => {
  const levels = [0, 1, 2, 3, 4, 6, 10];

  it('have exactly one answer, the true one, on hundreds of seeds', () => {
    let checked = 0;
    for (const level of levels) {
      for (let seed = 0; seed < (level < 3 ? 80 : 30); seed++) {
        const c = generate(seed * 104729 + 17, level);
        expect(survivors(c, open(c))).toEqual([c.solution]);
        expect(settles(c, c.proof)).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('agree with a brute force that reads every statement literally', () => {
    for (const [seed, level] of [[1, 0], [2, 1], [3, 1], [4, 2], [5, 3]] as const) {
      const c = generate(seed, level);
      expect(bruteForce(c, open(c))).toEqual(survivors(c, open(c)));
      expect(bruteForce(c, c.proof)).toEqual([c.solution]);
      const partial = c.proof.slice(1);
      expect(bruteForce(c, partial)).toEqual(survivors(c, partial));
    }
  });

  it('cannot be solved from fewer facts than the level promises', () => {
    for (const level of levels) {
      for (let seed = 0; seed < 6; seed++) {
        const c = generate(seed + 500, level);
        expect(needsAtLeast(c, open(c), Math.min(3, specFor(level).floor))).toBe(true);
        expect(c.proof.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('keep every proof fact necessary', () => {
    const c = generate(77, 3);
    for (const id of c.proof) expect(settles(c, c.proof.filter((x) => x !== id))).toBe(false);
  });

  it('say nothing that is not literally so, over 500 cases', () => {
    for (let n = 0; n < 500; n++) {
      const c = generate(n * 131 + 9, n % 8);
      const { who, slot, place } = c.solution;
      const at = (s: number, pl: number): number => c.truth[s]!.reduce((m, x, p) => (x === pl ? m | 1 << p : m), 0);
      const lie = c.alibi[who]![slot]!;
      c.facts.forEach((f, id) => {
        const literal = (): boolean => {
          switch (f.kind) {
            // "I was there, with exactly these": the company is complete.
            case 'alibi': return c.truth[f.slot]![f.by] === f.place && f.mates === (at(f.slot, f.place) & ~(1 << f.by));
            case 'empty': return at(f.slot, f.place) === 0;
            case 'saw': return c.truth[f.slot]![f.who] === f.place;
            case 'hat': return c.cast.some((p, i) => p.look.hat > 0 && c.truth[f.slot]![i] === f.place);
            // "Still untouched at this hour, the theft came later" and "already empty, it came earlier".
            case 'there': return slot > f.slot;
            case 'gone': return slot < f.slot;
            case 'scene': return place === f.place;
            case 'trace': return (f.cat === 0 ? c.cast[who]!.scent : c.cast[who]!.smoke) === f.value;
          }
        };
        expect(literal(), `case ${n}, fact ${id} (${f.kind})`).toBe(id !== lie);
      });
    }
  });

  it('are quick to make, whatever the seed', () => {
    const times: number[] = [];
    for (let n = 0; n < 150; n++) {
      const t = performance.now();
      generate(n * 7 + 100_003, 3 + (n % 8));
      times.push(performance.now() - t);
    }
    // Generous, for a busy machine: a typical case takes a few milliseconds.
    expect(times.sort((a, b) => a - b)[75]!).toBeLessThan(40);
  });

  it('tell the truth everywhere except the one lie', () => {
    for (let seed = 0; seed < 60; seed++) {
      const c = generate(seed, 1 + (seed % 5));
      const { who, slot, place } = c.solution;
      expect(c.truth[slot]!.filter((p) => p === place)).toHaveLength(1);
      expect(c.truth[slot]![who]).toBe(place);
      c.facts.forEach((f, id) => {
        const lie = id === c.alibi[who]![slot];
        if (f.kind === 'alibi') {
          expect(f.place === c.truth[f.slot]![f.by]).toBe(!lie);
          const together = c.cast.reduce((m, _, p) => (p !== f.by && c.truth[f.slot]![p] === f.place ? m | 1 << p : m), 0);
          expect(f.mates).toBe(together);
        } else if (f.kind === 'empty') expect(c.truth[f.slot]).not.toContain(f.place);
        else if (f.kind === 'saw') expect(c.truth[f.slot]![f.who]).toBe(f.place);
        else if (f.kind === 'hat') expect(c.truth[f.slot]!.some((pl, p) => pl === f.place && c.cast[p]!.look.hat > 0)).toBe(true);
        else if (f.kind === 'there') expect(slot).toBeGreaterThan(f.slot);
        else if (f.kind === 'gone') expect(slot).toBeLessThan(f.slot);
      });
    }
  });

  it('always offer a contradiction to find, and every contradiction involves the lie or the truth it hides', () => {
    for (let seed = 0; seed < 40; seed++) {
      const c = generate(seed, 3);
      const lie = c.alibi[c.solution.who]![c.solution.slot]!;
      const heard = [...c.alibi.flat(), ...c.notice];
      expect(heard.some((id) => contradicts(c, lie, id))).toBe(true);
      for (const a of heard) for (const b of heard) if (a !== lie && b !== lie) expect(contradicts(c, a, b)).toBe(false);
    }
  });

  it('are the same for the same seed and differ between seeds', () => {
    const a = JSON.stringify(generate(9, 3));
    for (let i = 0; i < 45; i++) generate(1000 + i, 1); // flush the cache
    expect(JSON.stringify(generate(9, 3))).toBe(a);
    expect(JSON.stringify(generate(10, 3))).not.toBe(a);
  });

  it('give a titled passenger the job the title says', () => {
    let seen = 0;
    for (let seed = 0; seed < 120; seed++) {
      const c = generate(seed, 2);
      for (const p of c.cast) {
        const job = NAMES[p.name]!.job;
        if (job === undefined) continue;
        expect(p.job).toBe(job);
        seen++;
      }
      expect(new Set(c.cast.map((p) => p.job)).size).toBe(c.cast.length);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('give every passenger a job that fits the name, and clothes that fit the job', () => {
    for (let seed = 0; seed < 120; seed++) {
      for (const p of generate(seed, 2).cast) {
        const allowed = NAMES[p.name]!.jobs;
        if (allowed) expect(allowed).toContain(p.job);
        if (p.name < WOMEN) expect([12, 14]).not.toContain(p.job);
        expect(p.look.job).toBe(p.job);
      }
    }
  });

  it('leave at least half the night spare on the shortest honest way', () => {
    for (const level of levels) {
      for (let seed = 0; seed < 25; seed++) {
        const c = generate(seed * 31 + 2, level);
        expect(proofMinutes(c)).toBeLessThanOrEqual(MINUTES / 2);
      }
    }
  });

  it('seat every passenger in a carriage of the case', () => {
    for (let seed = 0; seed < 50; seed++) {
      const c = generate(seed, seed % 7);
      expect(c.seat).toHaveLength(c.cast.length);
      for (const s of c.seat) expect(c.places).toContain(s);
      expect(c.places).toContain(c.start);
      expect(new Set(c.cast.map((p) => p.name)).size).toBe(c.cast.length);
      expect(new Set(c.cast.map((p) => p.voice)).size).toBe(c.cast.length);
    }
  });
});
