/**
 * A run is a mode, a seed and the list of actions: one byte for the kind, one per argument.
 * Bump RULES_VERSION with every change that can alter a run (scores, costs, generator, random numbers).
 */
import { ARITY, act, createRun, type Action, type Mode, type Run } from './run';

export const RULES_VERSION = 3;
export const MAX_RECORDING = 4000;

export function encode(actions: readonly Action[]): Uint8Array {
  return Uint8Array.from(actions.flat());
}

export interface ReplayResult {
  score: number;
  /** Cases solved. */
  reached: number;
  /** Daily: the case was solved. Endless: the whole line was solved. */
  won: boolean;
  /** Actions taken. */
  ticks: number;
}

/** The run and its actions as they stand after `data`, finished or not; null when the data makes no sense. */
export function restore(mode: Mode, seed: number, data: Uint8Array, cancelled?: () => boolean): { run: Run; actions: Action[] } | null {
  if (data.length > MAX_RECORDING || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
  const run = createRun(mode, seed);
  const actions: Action[] = [];
  let i = 0;
  while (i < data.length) {
    if (cancelled?.()) return null;
    const kind = data[i]!;
    if (kind < 1 || kind >= ARITY.length) return null;
    const end = i + 1 + ARITY[kind]!;
    if (end > data.length) return null;
    const a = Array.from(data.subarray(i, end)) as Action;
    if (!act(run, a)) return null;
    actions.push(a);
    i = end;
  }
  return { run, actions };
}

export function replay(mode: string, seed: number, data: Uint8Array, cancelled?: () => boolean): ReplayResult | null {
  if ((mode !== 'endless' && mode !== 'daily') || !(data instanceof Uint8Array)) return null;
  const out = restore(mode, seed, data, cancelled);
  if (!out || !out.run.over) return null;
  const { run } = out;
  return { score: run.score, reached: run.solved, won: mode === 'daily' ? run.solved === 1 : !!run.last?.solved, ticks: run.actions };
}
