import { describe, expect, it } from 'vitest';
import { parseEmbedMessage } from '../../src/app/embed';
import { parseParams } from '../../src/app/params';
import { finish, playBot, solveStep, step, wrongAccusation, type Skill } from '../../src/core/bot';
import { dailySeed } from '../../src/core/daily';
import { encode, MAX_RECORDING, replay, restore } from '../../src/core/replay';
import { createRng, int } from '../../src/core/rng';
import { ByteReader, ByteWriter } from '../../src/core/bytes';
import {
  ACCUSE, act, ASK, createRun, FIND_POINTS, GO, MARK, MAX_CASES, NOTICE, SEARCH, SOLVE_POINTS, timeLeft, type Action, type Run,
} from '../../src/core/run';
import { contradicts } from '../../src/core/solver';
import { MINUTES } from '../../src/core/types';

const lie = (r: Run): number => r.case.alibi[r.case.solution.who]![r.case.solution.slot]!;
const must = (r: Run, a: Action) => {
  const out = act(r, a);
  expect(out, JSON.stringify(a)).not.toBeNull();
  return out!;
};
const hear = (r: Run, id: number): void => {
  const c = r.case;
  const p = c.alibi.findIndex((ids) => ids.includes(id));
  const who = p >= 0 ? p : c.notice.indexOf(id);
  if (c.seat[who] !== r.here) must(r, [GO, c.seat[who]!]);
  must(r, p >= 0 ? [ASK, p, c.alibi[p]!.indexOf(id)] : [NOTICE, who]);
};

describe('the clock', () => {
  it('moves with actions only, by the rules', () => {
    const r = createRun('daily', 5);
    const other = r.case.places.find((p) => p !== r.here)!;
    const distance = Math.abs(other - r.here);
    must(r, [GO, other]);
    expect(r.used).toBe(distance * 5);
    must(r, [SEARCH]);
    expect(r.used).toBe(distance * 5 + 20);
    expect(act(r, [SEARCH])).toBeNull();
    expect(act(r, [GO, other])).toBeNull();
    expect(r.used).toBe(distance * 5 + 20);
  });

  it('asks only people in the same carriage, and only once', () => {
    const r = createRun('daily', 5);
    const c = r.case;
    const here = c.seat.findIndex((s) => s === r.here);
    const away = c.seat.findIndex((s) => s !== r.here);
    expect(act(r, [ASK, away, 0])).toBeNull();
    must(r, [ASK, here, 0]);
    expect(r.used).toBe(15);
    expect(act(r, [ASK, here, 0])).toBeNull();
    expect(act(r, [ASK, here, 9])).toBeNull();
    expect(act(r, [NOTICE, 99])).toBeNull();
  });

  it('ends the night at 05.00: nothing but an accusation is left', () => {
    const r = createRun('daily', 8);
    for (let i = 0; i < 200; i++) {
      const to = r.case.places[i % r.case.places.length]!;
      if (!act(r, [GO, to]) && timeLeft(r) < 5) break;
    }
    expect(r.used).toBeLessThanOrEqual(MINUTES);
    expect(timeLeft(r)).toBeLessThan(20);
    expect(act(r, [SEARCH])).toBeNull();
    must(r, wrongAccusation(r));
    expect(r.over).toBe(true);
  });
});

describe('contradictions', () => {
  it('pay a bonus fact and points when right, and cost 15 minutes when wrong', () => {
    const r = createRun('daily', 12);
    const c = r.case;
    const heard = [...c.alibi.flat(), ...c.notice];
    const partner = heard.find((id) => contradicts(c, lie(r), id))!;
    hear(r, lie(r));
    hear(r, partner);
    const innocent = heard.find((id) => id !== lie(r) && id !== partner && !r.known.includes(id))!;
    hear(r, innocent);
    const before = r.used;
    expect(must(r, [MARK, partner, innocent]).right).toBe(false);
    expect(r.used).toBe(before + 15);
    const out = must(r, [MARK, lie(r), partner]);
    expect(out.right).toBe(true);
    expect(out.learned).toHaveLength(1);
    expect(c.bonus).toContain(out.learned[0]);
    expect(r.used).toBe(before + 15);
    expect(act(r, [MARK, partner, lie(r)]), 'the same pair twice').toBeNull();
    must(r, [ACCUSE, c.solution.who, c.solution.place, c.solution.slot]);
    expect(r.last!.points).toBe(SOLVE_POINTS + r.last!.left * 4 + FIND_POINTS);
  });

  it('are refused unseen once the night or the tally is over', () => {
    const r = createRun('daily', 12);
    const heard = [...r.case.alibi.flat(), ...r.case.notice];
    const partner = heard.find((id) => contradicts(r.case, lie(r), id))!;
    const other = heard.find((id) => id !== lie(r) && id !== partner && !contradicts(r.case, lie(r), id))!;
    hear(r, lie(r));
    hear(r, partner);
    hear(r, other);
    r.used = MINUTES;
    expect(act(r, [MARK, lie(r), partner]), 'right pair at 05.00').toBeNull();
    expect(act(r, [MARK, lie(r), other]), 'wrong pair at 05.00').toBeNull();
    r.used = 0;
    r.finds = [[90, 91], [92, 93]];
    expect(act(r, [MARK, lie(r), partner])).toBeNull();
    expect(act(r, [MARK, lie(r), other])).toBeNull();
    expect(r.used).toBe(0);
  });

  it('cannot mark what has not been heard, or two clues', () => {
    const r = createRun('daily', 12);
    expect(act(r, [MARK, 0, 1])).toBeNull();
    must(r, [GO, r.case.solution.place]);
    must(r, [SEARCH]);
    const [a, b] = r.case.search[r.case.solution.place]!;
    expect(act(r, [MARK, a!, b!])).toBeNull();
  });
});

describe('accusing', () => {
  it('needs person, carriage and time all right', () => {
    for (const change of [1, 2, 3]) {
      const r = createRun('daily', 30);
      const s = r.case.solution;
      const who = change === 1 ? (s.who + 1) % 6 : s.who;
      const place = change === 2 ? (s.place + 1) % 5 : s.place;
      const slot = change === 3 ? (s.slot + 1) % 4 : s.slot;
      must(r, [ACCUSE, who, place, slot]);
      expect(r.last!.solved).toBe(false);
      expect(r.score).toBe(0);
    }
  });

  it('carries the endless line on until the first mistake, and stops at twenty cases', () => {
    const r = createRun('endless', 4);
    finish(r, 3);
    expect(r.solved).toBe(3);
    expect(r.over).toBe(true);
    expect(r.index).toBe(3);
    const all = createRun('endless', 4);
    const done = finish(all, 99);
    expect(all.solved).toBe(MAX_CASES);
    expect(all.over).toBe(true);
    expect(act(all, [GO, 0])).toBeNull();
    const data = encode(done);
    expect(data.length).toBeLessThan(MAX_RECORDING);
    const again = replay('endless', 4, data);
    expect(again).toEqual({ score: all.score, reached: 20, won: true, ticks: done.length });
  });

  it('gives a fresh clock to the next case', () => {
    const r = createRun('endless', 4);
    while (r.index === 0) must(r, solveStep(r));
    expect(r.used).toBe(0);
    expect(r.known).toEqual([]);
  });
});

describe('numbers in recordings', () => {
  it('hold 32 bits and refuse anything longer or padded', () => {
    const w = new ByteWriter();
    w.uint(0xffffffff);
    expect(new ByteReader(w.finish()).uint()).toBe(0xffffffff);
    expect(new ByteReader(Uint8Array.from([255, 255, 255, 255, 16])).uint()).toBeNull();
    expect(new ByteReader(Uint8Array.from([128, 128, 128, 128, 128, 1])).uint()).toBeNull();
    expect(new ByteReader(Uint8Array.from([128, 0])).uint()).toBeNull();
  });
});

describe('the clock matters', () => {
  it('cannot fit every question into one night', () => {
    const r = createRun('daily', 5);
    const c = r.case;
    const all = c.cast.length * (c.times.length + 1) * 15 + c.places.length * 20;
    expect(MINUTES / all).toBeGreaterThan(0.55);
    expect(MINUTES / all).toBeLessThan(0.7);
  });
});

describe('recordings', () => {
  it('replay every bot run to the same score, finished or half way', () => {
    for (let seed = 0; seed < 12; seed++) {
      const mode = seed % 2 ? 'daily' : 'endless';
      const run = createRun(mode, seed);
      const actions: Action[] = [];
      const r = createRng(seed);
      const skill: Skill = (['weak', 'average', 'good'] as const)[seed % 3]!;
      while (!run.over && actions.length < 90) {
        const a = step(run, skill, r);
        must(run, a);
        actions.push(a);
      }
      const half = restore(mode, seed, encode(actions));
      expect(half!.run).toEqual(run);
      if (run.over) expect(replay(mode, seed, encode(actions))!.score).toBe(run.score);
      else expect(replay(mode, seed, encode(actions))).toBeNull();
    }
  });

  it('reject garbage with null and never throw', () => {
    const r = createRng(99);
    const good = playBot('endless', 21).data;
    for (let i = 0; i < 1500; i++) {
      let data: Uint8Array;
      if (i % 2) {
        data = Uint8Array.from({ length: int(r, 60) }, () => int(r, i % 4 === 1 ? 8 : 256));
      } else {
        data = Uint8Array.from(good.subarray(0, int(r, good.length + 1)));
        if (data.length) data[int(r, data.length)] = int(r, 256);
      }
      const out = replay(i % 3 ? 'endless' : 'daily', 21, data);
      if (out) {
        expect(out.score).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(out.score)).toBe(true);
      }
    }
    expect(replay('endless', 21, new Uint8Array(MAX_RECORDING + 1))).toBeNull();
    expect(replay('tutorial', 21, good)).toBeNull();
    expect(replay('endless', -1, good)).toBeNull();
    expect(replay('endless', 21, Uint8Array.from([...good, 3, 0]))).toBeNull();
    expect(replay('endless', 21, good, () => true)).toBeNull();
    expect(replay('endless', 22, good)?.score).not.toBe(replay('endless', 21, good)!.score);
  });

  it('give the same daily seed for the same day', () => {
    expect(dailySeed('2026-12-23')).toBe(dailySeed('2026-12-23'));
    expect(dailySeed('2026-12-23')).not.toBe(dailySeed('2026-12-24'));
  });
});

describe('balance', () => {
  it('rewards thinking: a careful bot solves, a random one mostly runs out of night', () => {
    const rate = (skill: Skill): number => {
      let solved = 0;
      for (let seed = 0; seed < 20; seed++) {
        const run = createRun('daily', seed * 31 + 5);
        const r = createRng(seed);
        while (!run.over) must(run, step(run, skill, r));
        solved += run.solved;
      }
      return solved / 20;
    };
    expect(rate('good')).toBeGreaterThan(0.9);
    expect(rate('average')).toBeGreaterThan(0.5);
    expect(rate('average')).toBeLessThan(0.95);
    expect(rate('weak')).toBeLessThan(0.4);
  });
});

describe('page', () => {
  it('accepts only its own host messages', () => {
    expect(parseEmbedMessage({ target: 'geceekspresi', type: 'pause' })).toEqual({ target: 'geceekspresi', type: 'pause' });
    expect(parseEmbedMessage({ target: 'huzme', type: 'pause' })).toBeNull();
    expect(parseEmbedMessage({ target: 'geceekspresi', type: 'mute', muted: 'yes' })).toBeNull();
    expect(parseEmbedMessage([1])).toBeNull();
  });

  it('reads parameters strictly', () => {
    expect(parseParams('?seed=5')).toMatchObject({ test: false, seed: null });
    expect(parseParams('?test=1&seed=5&lang=tr')).toMatchObject({ test: true, seed: 5, lang: 'tr' });
  });
});
