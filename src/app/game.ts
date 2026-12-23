import { createAudio } from '../audio';
import type { Lang, RunRecord, Screen } from '../contracts';
import { solveStep, wrongAccusation } from '../core/bot';
import { dailySeed } from '../core/daily';
import { encode, MAX_RECORDING, restore, RULES_VERSION } from '../core/replay';
import { ACCUSE, act, createRun, type Action, type Mode, type Run } from '../core/run';
import { createRenderer, medallion, seats, type Picture, type Renderer } from '../render';
import { createUi, type MenuState, type Ui } from '../ui';
import { fromBase64, toBase64 } from './base64';
import { createEmbed } from './embed';
import { parseParams, randomSeed } from './params';
import { createStore } from './store';

/** The scores of a day are taken for a while after midnight UTC. */
const GRACE_MS = 55 * 60_000;

export interface Game { destroy(): void }

/** `seen` is what storage held when this tab last read or wrote it: a difference means another tab moved on. */
interface Session { run: Run; actions: Action[]; day: string | null; seen?: string }
type Scored = 'daily' | 'endless';

/** Whether scores of that day are still taken. */
const stillTaken = (day: string | null): boolean => day === null || [utcDay(), utcDay(Date.now() - GRACE_MS)].includes(day);
interface Saved { day: string | null; seed: number; data: string }

const utcDay = (at = Date.now()): string => new Date(at).toISOString().slice(0, 10);
const object = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? v as Record<string, unknown> : {});
const count = (v: unknown): number => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0);

export function createGame(canvas: HTMLCanvasElement, root: HTMLElement): Game {
  const params = parseParams(location.search);
  const store = createStore(() => window.localStorage);
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const settings = object(store.read('settings'));
  let lang: Lang = params.lang ?? (settings.lang === 'tr' || settings.lang === 'en' ? settings.lang : navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en');
  let motionChoice = typeof settings.reducedMotion === 'boolean' ? settings.reducedMotion : null;
  let reducedMotion = motionChoice ?? systemMotion.matches;
  let muted = settings.muted === true;
  let tutorialDone = object(store.read('tutorial')).done === true;

  let screen: Screen = 'menu';
  let session: Session | null = null;
  let renderer: Renderer | null = null;
  let hostLeaderboard = false;
  let hostPaused = false;
  let lastRecord: RunRecord | null = null;
  let destroyed = false;
  let frameId = 0;
  let last = 0;

  const audio = createAudio();
  audio.shell.setMuted(muted);

  const saveSettings = (): void => store.write('settings', { lang, muted, reducedMotion: motionChoice });

  // ---- Saved runs: stored as their own recordings, after every action ----
  const stored = (mode: Scored): string => JSON.stringify(store.read(mode));

  /** The stored run of a mode, of whatever day. */
  function parse(mode: Scored): Session | null {
    const s = object(store.read(mode));
    if (s.rules !== RULES_VERSION || typeof s.data !== 'string' || typeof s.seed !== 'number') return null;
    const day = typeof s.day === 'string' ? s.day : null;
    if (mode === 'daily' && (day === null || s.seed !== dailySeed(day))) return null;
    const restored = restore(mode, s.seed, fromBase64(s.data));
    return restored && { ...restored, day, seen: stored(mode) };
  }

  /** The run to carry on with: today's daily, or yesterday's still unfinished while its score is taken. */
  function load(mode: Scored): Session | null {
    const s = parse(mode);
    if (!s || mode !== 'daily' || s.day === utcDay()) return s;
    return stillTaken(s.day) && !s.run.over && s.actions.length ? s : null;
  }

  function save(s: Session): void {
    if (s.run.mode === 'tutorial') return;
    const saved: Saved & { rules: number } = { rules: RULES_VERSION, day: s.day, seed: s.run.seed, data: toBase64(encode(s.actions)) };
    // A run of an earlier day never replaces the record of a later one.
    const there = object(store.read(s.run.mode)).day;
    if (!(s.day && typeof there === 'string' && there > s.day)) store.write(s.run.mode, saved);
    s.seen = stored(s.run.mode);
    if (s.run.mode === 'endless') {
      const best = object(store.read('best'));
      if (s.run.score > count(best.score)) store.write('best', { score: s.run.score, cases: s.run.solved });
    }
  }

  // ---- Finished runs the host has not been given yet ----
  function pending(mode: Scored): RunRecord | null {
    const r = object(object(store.read('pending'))[mode]);
    const day = r.day === null ? null : typeof r.day === 'string' ? r.day : undefined;
    if (r.rules !== RULES_VERSION || r.mode !== mode || day === undefined || typeof r.data !== 'string') return null;
    if (typeof r.seed !== 'number' || count(r.score) <= 0 || !stillTaken(day)) return null;
    return { rules: RULES_VERSION, mode, day, seed: r.seed, score: count(r.score), data: r.data };
  }
  const setPending = (mode: Scored, record: RunRecord | null): void => store.write('pending', { ...object(store.read('pending')), [mode]: record });
  function keep(record: RunRecord): void {
    const mode = record.mode as Scored;
    // Of the long line only the best unsent run is worth keeping.
    if (mode === 'daily' || record.score >= (pending(mode)?.score ?? 0)) setPending(mode, record);
  }
  const wasSent = (record: RunRecord): boolean => object(store.read('sent'))[record.mode] === record.data;
  function send(record: RunRecord): boolean {
    if (!hostLeaderboard || !stillTaken(record.day)) return false;
    post({ source: 'geceekspresi', type: 'submit', ...record });
    const mode = record.mode as Scored;
    store.write('sent', { ...object(store.read('sent')), [mode]: record.data });
    if (pending(mode)?.data === record.data) setPending(mode, null);
    return true;
  }
  function unsent(): MenuState['unsent'] {
    if (!hostLeaderboard) return null;
    const record = pending('daily') ?? pending('endless');
    return record ? { mode: record.mode as Scored, score: record.score } : null;
  }

  function menuState(): MenuState {
    const daily = load('daily');
    const endless = load('endless');
    const best = object(store.read('best'));
    return {
      unsent: unsent(),
      first: !tutorialDone,
      daily: !daily ? { state: 'new', used: 0, score: 0 }
        : daily.run.over ? { state: 'done', used: 0, score: daily.run.score }
          : { state: daily.actions.length ? 'running' : 'new', used: daily.run.used, score: 0 },
      endless: { running: endless && !endless.run.over && endless.actions.length ? endless.run.index : null, best: count(best.score), cases: count(best.cases) },
    };
  }

  // ---- Screens ----
  function go(next: Screen): void {
    screen = next;
    hostPaused = false;
    if (next === 'paused') audio.shell.suspend(); else if (!document.hidden) audio.shell.resume();
    if (next === 'menu') ui.setMenu(menuState());
    ui.setScreen(next);
  }
  function toMenu(): void {
    session = null;
    ui.setRun(null, false);
    go('menu');
  }
  function pause(): void { if (screen === 'playing') go('paused'); }
  function resume(): void { if (screen === 'paused') go('playing'); }

  // ---- Runs ----
  function fresh(mode: Mode, seed: number): Session {
    const day = mode === 'daily' ? utcDay() : null;
    return { run: createRun(mode, day ? dailySeed(day) : seed), actions: [], day };
  }

  function begin(next: Session, briefing: boolean): void {
    // Inside an iframe, key events only arrive once the frame has focus.
    window.focus();
    audio.shell.unlock();
    session = next;
    if (next.run.mode !== 'tutorial') next.seen = stored(next.run.mode);
    lastRecord = null;
    // Left or reloaded between two cases of the line: the telegram and the briefing are still owed.
    const { run } = next;
    const between = run.mode === 'endless' && !run.over && !!run.last && next.actions[next.actions.length - 1]?.[0] === ACCUSE;
    ui.setRun(run, briefing || between, between ? run.last : null);
    go('playing');
  }

  function play(mode: 'daily' | 'endless' | 'tutorial'): void {
    if (mode === 'tutorial') { begin(fresh('tutorial', 0), true); return; }
    const saved = load(mode);
    if (mode === 'daily' && saved) {
      if (saved.run.over) { session = saved; showResult(saved, false); return; }
      begin(saved, !saved.actions.length);
      return;
    }
    if (saved && !saved.run.over) { begin(saved, !saved.actions.length); return; }
    const next = fresh(mode, params.seed ?? randomSeed());
    save(next);
    begin(next, true);
  }

  function record(s: Session): RunRecord | null {
    const { run } = s;
    if (run.mode === 'tutorial' || run.score <= 0) return null;
    const bytes = encode(s.actions);
    if (bytes.length > MAX_RECORDING) return null;
    return { rules: RULES_VERSION, mode: run.mode, day: s.day, seed: run.seed, score: run.score, data: toBase64(bytes) };
  }

  const canSubmit = (): boolean => hostLeaderboard && !!lastRecord && stillTaken(lastRecord.day);

  function showResult(s: Session, isRecord: boolean): void {
    const { run } = s;
    if (run.mode === 'tutorial' || !run.last) return;
    lastRecord = record(s);
    ui.setRun(run, false);
    ui.setResult({ mode: run.mode, end: run.last, score: run.score, solved: run.solved, submittable: canSubmit(), record: isRecord, sent: !!lastRecord && wasSent(lastRecord) });
    go('result');
  }

  /** When another tab has moved this run on, follow it instead of writing over it. */
  function overtaken(s: Session): boolean {
    const mode = s.run.mode;
    if (mode === 'tutorial' || stored(mode) === s.seen) return false;
    const other = parse(mode);
    if (!other || other.day !== s.day) return false;
    session = other;
    ui.setRun(other.run, false);
    if (other.run.over) showResult(other, false); else go('playing');
    return true;
  }

  function perform(a: Action): ReturnType<typeof act> {
    const s = session;
    if (!s || screen !== 'playing' || overtaken(s)) return null;
    const before = count(object(store.read('best')).score);
    const out = act(s.run, a);
    if (!out) return null;
    s.actions.push(a);
    save(s);
    if (out.end) {
      audio.effect(out.end.solved ? 'win' : 'lose');
      if (s.run.mode === 'tutorial') {
        tutorialDone = true;
        store.write('tutorial', { done: true });
      } else if (s.run.over) {
        post({ source: 'geceekspresi', type: 'gameover', score: s.run.score });
        const finished = record(s);
        if (finished) keep(finished);
        showResult(s, s.run.mode === 'endless' && s.run.score > before);
      }
    }
    return out;
  }

  const ui: Ui = createUi(root, {
    medallion, seats,
    act: perform,
    play,
    pause,
    resume,
    menu: toMenu,
    restart: () => {
      const mode = session?.run.mode;
      if (mode === 'tutorial') { play('tutorial'); return; }
      if (mode !== 'endless') return;
      const next = fresh('endless', randomSeed());
      save(next);
      begin(next, true);
    },
    submit: () => !!lastRecord && send(lastRecord),
    submitPending: (mode) => { const r = pending(mode); if (r) send(r); refreshMenu(); },
    toggleMute: () => mute(!muted, true),
    toggleMotion: () => { motionChoice = reducedMotion = !reducedMotion; saveSettings(); applyMotion(); },
    lang: (l) => { lang = l; saveSettings(); ui.setLang(l); label(); },
    sound: (kind) => { audio.shell.unlock(); audio.effect(kind); },
  }, { lang, muted, reducedMotion });

  /** The date, the host or another tab may have changed what the screen offers. */
  function refreshMenu(): void {
    if (screen === 'menu') { ui.setMenu(menuState()); ui.refresh(); }
    else if (screen === 'result') ui.setSubmittable(canSubmit());
  }

  function label(): void {
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', lang === 'tr' ? 'Gece treni' : 'A night train');
    document.title = lang === 'tr' ? 'GECE EKSPRESİ' : 'NIGHT EXPRESS';
    document.documentElement.lang = lang;
  }
  function applyMotion(): void {
    renderer?.setReducedMotion(reducedMotion);
    ui.setReducedMotion(reducedMotion);
  }
  function mute(on: boolean, persist: boolean): void {
    muted = on;
    audio.shell.setMuted(on);
    ui.setMuted(on);
    if (persist) saveSettings();
  }

  // ---- Picture ----
  function picture(): Picture {
    if (screen === 'result') return { kind: session?.run.last?.solved ? 'dawn' : 'fog' };
    if (!session || screen === 'menu') return { kind: 'menu' };
    const { run } = session;
    const moods = ui.moods();
    const sitters = run.case.cast.filter((_, p) => run.case.seat[p] === run.here).map((p, i) => ({ look: p.look, mood: moods[i] ?? 'calm' }));
    return { kind: 'car', place: run.here, stage: ui.stageBox(), sitters };
  }

  function size(): void { renderer?.resize(innerWidth, innerHeight, devicePixelRatio || 1); }

  function frame(now: number): void {
    frameId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    // Under a card nothing needs more than 30 frames a second.
    if (ui.covered && dt < 0.03) return;
    last = now;
    try { renderer!.render(picture(), screen === 'paused' ? 0 : dt); } catch (err) {
      cancelAnimationFrame(frameId);
      go('crashed');
      audio.shell.suspend();
      throw err;
    }
  }

  // ---- Page ----
  const post = createEmbed(window, (m) => {
    if (m.type === 'host') { hostLeaderboard = m.leaderboard; refreshMenu(); }
    else if (m.type === 'mute') mute(m.muted, false);
    else if (m.type === 'pause') { if (screen === 'playing') { pause(); hostPaused = true; } }
    else if (hostPaused && !document.hidden) resume();
  }, signal);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); audio.shell.suspend(); return; }
    if (screen !== 'paused' && screen !== 'crashed') audio.shell.resume();
    refreshMenu();
  }, { signal });
  window.addEventListener('blur', pause, { signal });
  window.addEventListener('pagehide', pause, { signal });
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => audio.shell.unlock(), { signal });
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'm') mute(!muted, true);
    else if (k === 'p') { if (screen === 'paused') resume(); else pause(); }
    else if (ui.key(k)) e.preventDefault();
    else if (k === 'escape') { if (screen === 'paused') resume(); else pause(); }
  }, { signal });
  window.addEventListener('resize', () => { size(); ui.refresh(); }, { signal });
  systemMotion.addEventListener('change', () => {
    if (motionChoice === null) { reducedMotion = systemMotion.matches; applyMotion(); }
  }, { signal });

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(frameId);
    lifetime.abort();
    audio.shell.destroy();
    ui.destroy();
    delete window.__game;
  }

  renderer = createRenderer(canvas);
  if (!renderer) {
    screen = 'unsupported';
    ui.setScreen('unsupported');
    return { destroy };
  }
  label();
  size();
  applyMotion();
  go('menu');

  if (params.test) {
    window.__game = {
      get screen() { return screen; },
      snapshot: () => (session ? structuredClone(session.run) : null),
      // Nothing moves with real time in this game, so there is nothing to hold.
      setManual: () => {},
      tick: () => {},
      start: (mode, seed) => begin(fresh(mode as Mode, seed ?? randomSeed()), false),
      autoplay: () => {
        const s = session;
        if (!s) return;
        const first = s.run.solved;
        while (session === s && !s.run.over && screen === 'playing') {
          let a = solveStep(s.run);
          if (s.run.mode === 'endless' && s.run.solved - first >= 2) a = wrongAccusation(s.run);
          if (!perform(a) && !perform(wrongAccusation(s.run))) break;
        }
      },
    };
  }

  last = performance.now();
  frameId = requestAnimationFrame(frame);
  post({ source: 'geceekspresi', type: 'ready' });
  return { destroy };
}
