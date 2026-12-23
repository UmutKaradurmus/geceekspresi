// The interface: cards, tickets and the notebook, rebuilt from the run after every action.
import './styles.css';
import type { Lang, Screen } from '../contracts';
import { lettering } from '../core/lettering';
import { FIND_POINTS, markable, MAX_FINDS, timeLeft, type Action, type CaseEnd, type Run } from '../core/run';
import { contradicts } from '../core/solver';
import { personName, sentence, telegram } from '../core/text';
import { ACCUSE, ASK, GO, MARK, NOTICE, SEARCH } from '../core/run';
import { ASK_COST, MINUTES, SEARCH_COST, TIMES, WALK_COST, type Case, type Look } from '../core/types';
import { capital, ITEMS, JOBS, PLACE_NAMES, POCKETS, SCENTS, upperName } from '../core/words';
import { carriageArt, clockArt, ENGINE_ART, ICONS, PLACE_ICONS } from './icons';
import { text, type Key } from './strings';

export type Mood = 'calm' | 'nervous' | 'caught';
export interface Box { x: number; y: number; w: number; h: number }
export type Sound = 'tap' | 'page' | 'scratch' | 'tick' | 'walk' | 'search' | 'right' | 'wrong' | 'win' | 'lose';

export interface UiHost {
  medallion(look: Look, mood: Mood, size: number): HTMLCanvasElement;
  seats(n: number, w: number, h: number): { rects: Box[]; table: number };
  /** Performs an action on the current run; null when it was refused. */
  act(a: Action): { learned: number[]; right?: boolean; end?: CaseEnd } | null;
  play(mode: 'daily' | 'endless' | 'tutorial'): void;
  pause(): void;
  resume(): void;
  menu(): void;
  restart(): void;
  /** False when the day of that run can no longer take scores. */
  submit(): boolean;
  submitPending(mode: 'daily' | 'endless'): void;
  toggleMute(): void;
  toggleMotion(): void;
  lang(l: Lang): void;
  sound(kind: Sound): void;
}

export interface MenuState {
  /** A finished run the host has not been given yet. */
  unsent?: { mode: 'daily' | 'endless'; score: number } | null;
  first: boolean;
  daily: { state: 'new' | 'running' | 'done'; used: number; score: number };
  endless: { running: number | null; best: number; cases: number };
}
export interface ResultState { mode: 'daily' | 'endless'; end: CaseEnd; score: number; solved: number; submittable: boolean; record: boolean; sent: boolean }

/** The finger that ended a case must not press the button that appears under it. */
const GUARD_MS = 450;

type Sheet =
  | { kind: 'person'; who: number }
  | { kind: 'book'; tab: 'grid' | 'notes' }
  | { kind: 'accuse' }
  | { kind: 'found'; ids: number[] }
  | { kind: 'clash'; right: boolean; learned: number[]; who: number }
  | { kind: 'how' }
  | null;

export function createUi(root: HTMLElement, host: UiHost, initial: { lang: Lang; muted: boolean; reducedMotion: boolean }) {
  let { lang, muted, reducedMotion } = initial;
  let screen: Screen = 'menu';
  let run: Run | null = null;
  let menu: MenuState = { first: true, daily: { state: 'new', used: 0, score: 0 }, endless: { running: null, best: 0, cases: 0 } };
  let result: ResultState | null = null;
  let sheet: Sheet = null;
  let howOnMenu = false;
  /** The briefing that opens a case, and the telegram that closes one in the middle of a run. */
  let briefing = false;
  let ending: CaseEnd | null = null;
  let picked: number | null = null;
  let marking: number | null = null;
  let cell: { who: number; slot: number } | null = null;
  const choice: { who: number; place: number; slot: number } = { who: -1, place: -1, slot: -1 };
  let shownAt = 0;
  let sent = false;
  let expired = false;
  let typing = 0;
  /** How far the current telegram has been typed: a rebuild must not start it over. */
  let telex = { value: '', n: 0 };
  /** Where each list was scrolled to, so that a rebuild does not jump. */
  let lastSheet = '';

  const t = (key: Key, vars?: Record<string, string | number>): string => text(lang, key, vars);
  const names = (p: number): string => personName(run!.case, p, lang);
  const placeName = (id: number): string => PLACE_NAMES[id]![lang];

  type Child = Node | string | null | false | undefined;
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...children: Child[]): HTMLElementTagNameMap[K] {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...children.filter((c): c is Node | string => !!c));
    return n;
  }
  const art = (markup: string, cls: string): HTMLSpanElement => {
    const n = el('span', cls);
    n.innerHTML = markup;
    return n;
  };
  function button(cls: string, key: string, act: () => void, ...children: Child[]): HTMLButtonElement {
    const b = el('button', cls, ...children);
    b.type = 'button';
    b.dataset.key = key;
    b.addEventListener('click', () => {
      if (performance.now() - shownAt < GUARD_MS && (screen === 'result' || ending)) return;
      act();
    });
    return b;
  }
  const label = (b: HTMLButtonElement, name: string): HTMLButtonElement => { b.setAttribute('aria-label', name); return b; };

  /** A headline in the game's own letters. */
  function deco(value: string, cls: string): HTMLElement {
    const { d, width } = lettering(value);
    const h = el('h2', `ge-deco ${cls}`);
    h.setAttribute('aria-label', value);
    h.innerHTML = `<svg viewBox="-12 -30 ${width + 24} 148" aria-hidden="true"><path class="a" d="${d}"/><path class="b" d="${d}"/></svg>`;
    return h;
  }

  function face(c: Case, who: number, mood: Mood, size: number): HTMLElement {
    const src = host.medallion(c.cast[who]!.look, mood, size * Math.min(2, devicePixelRatio || 1));
    const copy = document.createElement('canvas');
    copy.width = src.width;
    copy.height = src.height;
    copy.getContext('2d')!.drawImage(src, 0, 0);
    copy.className = 'ge-face';
    copy.style.width = `${size}px`;
    return copy;
  }

  const top = el('header', 'ge-top');
  const stage = el('main', 'ge-stage');
  const train = el('nav', 'ge-train');
  const bar = el('footer', 'ge-bar');
  const hud = el('div', 'ge-hud', top, stage, train, bar);
  const layer = el('div', 'ge-layer');
  const live = el('p', 'ge-sr');
  live.setAttribute('aria-live', 'polite');
  root.replaceChildren(hud, layer, live);
  root.classList.add('ge-ui');

  const say = (message: string): void => { live.textContent = message; };

  // ---- Actions ----
  function doAct(a: Action): ReturnType<UiHost['act']> {
    const out = host.act(a);
    if (!out) return null;
    if (out.end) {
      sheet = null;
      briefing = false;
      // A result screen follows from the host; otherwise the telegram is shown over the next case.
      if (screen === 'playing') { ending = out.end; shownAt = performance.now(); }
    }
    return out;
  }

  function walk(place: number): void {
    if (!run || place === run.here) return;
    if (!doAct([GO, place])) return;
    host.sound('walk');
    sheet = null;
    rebuild();
  }

  /** Goes to a passenger if need be, then asks. */
  function ask(who: number, slot: number | null): void {
    if (!run) return;
    const c = run.case;
    const seat = c.seat[who]!;
    const need = Math.abs(seat - run.here) * WALK_COST + ASK_COST;
    if (need > timeLeft(run)) return;
    if (seat !== run.here) doAct([GO, seat]);
    const out = doAct(slot === null ? [NOTICE, who] : [ASK, who, slot]);
    if (!out) return;
    host.sound('scratch');
    say(sentence(c, out.learned[0]!, lang));
    rebuild();
  }

  function search(): void {
    const out = doAct([SEARCH]);
    if (!out) return;
    host.sound('search');
    sheet = { kind: 'found', ids: out.learned };
    say(out.learned.length ? out.learned.map((id) => sentence(run!.case, id, lang)).join(' ') : t('foundNothing'));
    rebuild();
  }

  function markPair(a: number, b: number): void {
    if (!run) return;
    const c = run.case;
    if (run.finds.length >= MAX_FINDS) { say(t('already')); marking = null; picked = null; rebuild(); return; }
    const out = doAct([MARK, a, b]);
    marking = null;
    picked = null;
    cell = null;
    if (!out) { rebuild(); return; }
    const teller = out.learned.length ? c.facts[out.learned[0]!]!.by : c.facts[b]!.by >= 0 ? c.facts[b]!.by : c.facts[a]!.by;
    sheet = { kind: 'clash', right: !!out.right, learned: out.learned, who: teller };
    host.sound(out.right ? 'right' : 'wrong');
    say(t(out.right ? 'caught' : 'missed'));
    rebuild();
  }

  function open(next: Sheet): void {
    sheet = next;
    picked = marking = null;
    cell = null;
    if (next?.kind === 'accuse') choice.who = choice.place = choice.slot = -1;
    host.sound(next ? 'page' : 'tap');
    rebuild();
  }

  // ---- The playing screen ----
  function caseLabel(r: Run): string {
    return r.mode === 'daily' ? t('caseDaily') : r.mode === 'tutorial' ? t('caseTutorial') : t('caseEndless', { n: r.index + 1 });
  }
  const clockText = (used: number): string => {
    const total = (23 * 60 + used) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}.${String(total % 60).padStart(2, '0')}`;
  };

  function tip(r: Run): string | null {
    if (r.mode !== 'tutorial') return timeLeft(r) <= 0 ? t('noTime') : null;
    const c = r.case;
    const testimony = r.known.filter((id) => c.facts[id]!.by >= 0);
    if (!testimony.length) return t('tipAsk');
    if (!r.known.some((id) => c.facts[id]!.kind === 'scene')) return t('tipSearch');
    if (!r.finds.length) return t(testimony.some((a) => testimony.some((b) => contradicts(c, a, b))) ? 'tipContradict' : 'tipMore');
    return t('tipAccuse');
  }

  function buildHud(): void {
    if (!run) return;
    const r = run, c = r.case;
    const clock = el('div', 'ge-clock', art(clockArt(r.used), 'ge-dial'), el('strong', '', clockText(r.used)));
    clock.setAttribute('role', 'timer');
    clock.setAttribute('aria-label', `${clockText(r.used)}, ${t('clockLeft', { n: timeLeft(r) })}`);
    const low = el('i', 'ge-fuse');
    low.style.setProperty('--left', String(timeLeft(r) / MINUTES));
    top.replaceChildren(
      label(button('ge-round', 'pause', host.pause, art(ICONS.pause, 'ge-icon')), t('pause')),
      el('div', 'ge-case', el('small', '', caseLabel(r)), el('strong', '', ITEMS[c.item]![lang]), low),
      clock,
    );

    // The train.
    const cars = c.places.map((place) => {
      const heads = c.seat.filter((s) => s === place).length;
      const cost = Math.abs(place - r.here) * WALK_COST;
      const b = button(`ge-car${place === r.here ? ' here' : ''}`, `car${place}`, () => walk(place),
        art(carriageArt(place, heads), 'ge-carart'),
        el('span', 'ge-carname', art(PLACE_ICONS[place]!, 'ge-icon'), el('span', '', place === r.here ? '●' : t('min', { n: cost }))));
      b.disabled = place !== r.here && cost > timeLeft(r);
      if (place === r.here) b.setAttribute('aria-current', 'location');
      return label(b, `${placeName(place)}, ${heads}${place === r.here ? '' : `, ${t('min', { n: cost })}`}`);
    });
    train.replaceChildren(...cars, art(ENGINE_ART, 'ge-engine'));

    bar.replaceChildren(
      button('ge-ticket ge-bookbtn', 'book', () => open({ kind: 'book', tab: 'grid' }), art(ICONS.book, 'ge-icon'), el('span', '', t('notebook')), r.known.length ? el('em', '', String(r.known.length)) : null),
      button('ge-ticket ge-accusebtn', 'accuse', () => open({ kind: 'accuse' }), art(ICONS.signal, 'ge-icon'), el('span', '', t('accuse'))),
    );

    // Carriage name, search and the passengers.
    const here = c.seat.map((s, p) => (s === r.here ? p : -1)).filter((p) => p >= 0);
    const plate = el('h2', 'ge-plate', art(PLACE_ICONS[r.here]!, 'ge-icon'), el('span', '', placeName(r.here)));
    const done = r.searched.includes(r.here);
    const searchButton = button('ge-search', 'search', search, art(ICONS.lens, 'ge-icon'),
      el('span', '', el('span', '', done ? t('searched') : t('search')), done ? null : el('small', '', t('min', { n: SEARCH_COST }))));
    searchButton.disabled = done || timeLeft(r) < SEARCH_COST;
    if (done) searchButton.classList.add('done');
    const note = tip(r);
    const head = el('div', 'ge-stagehead', plate, searchButton);
    stage.replaceChildren(head, note ? el('p', 'ge-tip', note) : '', here.length ? '' : el('p', 'ge-empty', t('emptyCar')));
    const { width, height } = stage.getBoundingClientRect();
    const layout = host.seats(here.length, width, height);
    here.forEach((p, i) => {
      const rect = layout.rects[i]!;
      const b = label(button('ge-seat', `seat${p}`, () => open({ kind: 'person', who: p }), el('span', 'ge-name', names(p))), `${names(p)}, ${JOBS[c.cast[p]!.job]![lang]}`);
      const cellWidth = Math.max(48, Math.min(rect.w, (width - 4) / Math.max(1, here.length)));
      b.style.left = `${rect.x + rect.w / 2 - cellWidth / 2}px`;
      b.style.top = `${rect.y}px`;
      b.style.width = `${cellWidth}px`;
      b.style.height = `${height - rect.y}px`;
      stage.append(b);
    });
  }

  // ---- Sheets ----
  function panel(cls: string, title: string | null, ...children: Child[]): HTMLElement {
    const close = label(button('ge-round ge-close', 'close', () => open(null), art(ICONS.close, 'ge-icon')), t('close'));
    const box = el('div', `ge-card ${cls}`, el('div', 'ge-cardhead', title ? el('h3', '', title) : el('span'), close), el('div', 'ge-scroll', ...children));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    if (title) box.setAttribute('aria-label', title);
    const veil = el('div', 'ge-veil', box);
    veil.addEventListener('pointerdown', (e) => { if (e.target === veil) open(null); });
    return veil;
  }

  function quote(c: Case, id: number, cls = ''): HTMLElement {
    const f = c.facts[id]!;
    const head = f.by >= 0
      ? el('cite', '', `${names(f.by)}${f.kind === 'alibi' ? ` · ${TIMES[c.times[f.slot]!]}` : ''}`)
      : el('cite', '', t('clues'));
    return el('blockquote', `ge-quote ${cls}`, head, el('p', '', sentence(c, id, lang)));
  }

  function traits(c: Case, who: number): HTMLElement {
    const p = c.cast[who]!;
    return el('ul', 'ge-traits',
      el('li', '', t('scent', { x: SCENTS[p.scent]![lang] })),
      el('li', '', t('pocket', { x: POCKETS[p.smoke]![lang] })),
      el('li', '', t(p.look.hat ? 'hatYes' : 'hatNo')));
  }

  function personSheet(who: number): HTMLElement {
    const r = run!, c = r.case;
    const away = Math.abs(c.seat[who]! - r.here) * WALK_COST;
    const can = away + ASK_COST <= timeLeft(r);
    const lie = r.finds.some(([a, b]) => c.facts[a]!.by === who || c.facts[b]!.by === who);
    const asks = el('div', 'ge-asks', ...c.times.map((time, slot) => {
      const known = r.known.includes(c.alibi[who]![slot]!);
      const b = label(button('ge-time', `ask${slot}`, () => ask(who, slot), el('strong', '', TIMES[time]!), el('small', '', known ? '✓' : t('min', { n: away + ASK_COST }))), `${TIMES[time]}: ${t('whereWere')}`);
      b.disabled = known || !can;
      return b;
    }));
    const noticed = r.known.includes(c.notice[who]!);
    const other = button('ge-wide', 'notice', () => ask(who, null), el('span', '', t('noticed')), el('small', '', noticed ? '✓' : t('min', { n: away + ASK_COST })));
    other.disabled = noticed || !can;
    const said = r.known.filter((id) => c.facts[id]!.by === who);
    return panel('ge-person', null,
      el('div', 'ge-who', face(c, who, lie ? 'nervous' : 'calm', 104),
        el('div', '', deco(upperName(c.cast[who]!.name, lang), 'ge-namehead'), el('p', 'ge-job', capital(JOBS[c.cast[who]!.job]![lang], lang)),
          c.seat[who] === r.here ? null : el('p', 'ge-away', t('inPlace', { place: placeName(c.seat[who]!) })), traits(c, who))),
      el('h4', '', t('whereWere')), asks, other,
      el('div', 'ge-said', ...said.reverse().map((id) => quote(c, id))),
      timeLeft(r) < ASK_COST ? el('p', 'ge-hint', t('noTime')) : null);
  }

  // ---- The notebook ----
  function choose(id: number): void {
    if (marking !== null) {
      if (id === marking) return;
      picked = id;
    } else picked = id;
    cell = null;
    host.sound('tap');
    rebuild();
  }

  /** What others' learned statements say about where `who` was at `slot`. */
  function reports(r: Run, who: number, slot: number): { place: number; id: number }[] {
    return r.known.flatMap((id) => {
      const f = r.case.facts[id]!;
      if (f.kind === 'alibi' && f.slot === slot && f.by !== who && f.mates & 1 << who) return [{ place: f.place, id }];
      if (f.kind === 'saw' && f.slot === slot && f.who === who) return [{ place: f.place, id }];
      return [];
    });
  }

  function grid(r: Run): HTMLElement {
    const c = r.case;
    const table = el('div', 'ge-grid');
    table.style.setProperty('--cols', String(c.times.length));
    table.append(el('span'), ...c.times.map((time) => el('span', 'ge-th', TIMES[time]!)));
    c.cast.forEach((_, p) => {
      table.append(label(button('ge-rowhead', `row${p}`, () => open({ kind: 'person', who: p }), face(c, p, 'calm', 34), el('span', '', names(p))), names(p)));
      c.times.forEach((time, slot) => {
        const id = c.alibi[p]![slot]!;
        const known = r.known.includes(id);
        const f = c.facts[id]!;
        const seen = reports(r, p, slot);
        const places = [...new Set(seen.map((x) => x.place))];
        const on = (cell?.who === p && cell.slot === slot) || picked === id || marking === id;
        const b = button(`ge-cell${known ? ' known' : ''}${on ? ' on' : ''}${marking === id ? ' marked' : ''}`, `c${p}-${slot}`, () => {
          if (known) { choose(id); if (marking === null) cell = { who: p, slot }; rebuild(); }
          else if (marking === null) { cell = { who: p, slot }; picked = null; host.sound('tap'); rebuild(); }
          else if (seen.length) choose(seen[0]!.id);
        },
          known && f.kind === 'alibi' ? art(PLACE_ICONS[f.place]!, `ge-icon p${f.place}`) : el('span', 'ge-q', '·'),
          places.length ? el('span', 'ge-reports', ...places.map((pl) => art(PLACE_ICONS[pl]!, `ge-mini p${pl}`))) : null,
          r.finds.some((pair) => pair.includes(id)) ? art(ICONS.clash, 'ge-flag') : null);
        const own = known && f.kind === 'alibi' ? `${t('claims')}: ${placeName(f.place)}` : t('unknown');
        table.append(label(b, `${names(p)}, ${TIMES[time]}: ${own}${places.length ? `. ${t('seenBy')}: ${places.map(placeName).join(', ')}` : ''}`));
      });
    });
    const legend = el('p', 'ge-legend', ...c.places.map((p) => el('span', '', art(PLACE_ICONS[p]!, `ge-mini p${p}`), placeName(p))), el('em', '', t('legend')));
    return el('div', '', table, legend);
  }

  function notes(r: Run): HTMLElement {
    const c = r.case;
    const list = r.known.filter((id) => c.facts[id]!.kind !== 'alibi');
    if (!list.length) return el('p', 'ge-hint', t('nothingYet'));
    return el('div', 'ge-notes', ...list.map((id) => {
      const f = c.facts[id]!;
      return button(`ge-note${picked === id || marking === id ? ' on' : ''}${f.by < 0 ? ' clue' : ''}`, `note${id}`, () => choose(id),
        f.by >= 0 ? face(c, f.by, 'calm', 36) : art(ICONS.lens, 'ge-icon'), quote(c, id));
    }));
  }

  function reader(r: Run): HTMLElement {
    const c = r.case;
    if (marking !== null) {
      if (picked !== null && markable(r, marking, picked)) {
        const a = marking, b = picked;
        return el('div', 'ge-reader', quote(c, a, 'small'), quote(c, b, 'small'),
          el('div', 'ge-row', button('ge-btn', 'unmark', () => { picked = null; rebuild(); }, t('cancel')),
            button('ge-btn primary', 'confirm', () => markPair(a, b), t('confirm'))),
          el('p', 'ge-hint', t('confirmNote')));
      }
      return el('div', 'ge-reader', quote(c, marking, 'small'), el('p', 'ge-hint strong', t('markPick')),
        button('ge-btn', 'unmark', () => { marking = picked = null; rebuild(); }, t('cancel')));
    }
    if (picked !== null) {
      const id = picked;
      const f = c.facts[id]!;
      const seen = f.kind === 'alibi' ? reports(r, f.by, f.slot) : [];
      return el('div', 'ge-reader', quote(c, id),
        seen.length ? el('div', 'ge-chips', el('span', '', `${t('seenBy')}:`), ...seen.map((s) => button('ge-chip', `rep${s.id}`, () => choose(s.id), art(PLACE_ICONS[s.place]!, `ge-mini p${s.place}`), c.facts[s.id]!.by >= 0 ? names(c.facts[s.id]!.by) : ''))) : null,
        f.by < 0 ? null : r.finds.length >= MAX_FINDS ? el('p', 'ge-hint', t('already')) : timeLeft(r) <= 0 ? el('p', 'ge-hint', t('noTime'))
          : button('ge-btn primary', 'mark', () => { marking = id; picked = null; rebuild(); }, art(ICONS.clash, 'ge-icon'), t('mark')));
    }
    if (cell) {
      const { who, slot } = cell;
      const away = Math.abs(c.seat[who]! - r.here) * WALK_COST;
      const b = button('ge-btn primary', 'askcell', () => ask(who, slot), away ? t('notHere', { m: away + ASK_COST }) : t('ask', { n: ASK_COST }));
      b.disabled = away + ASK_COST > timeLeft(r);
      const seen = reports(r, who, slot);
      return el('div', 'ge-reader', el('p', '', t('notAsked', { name: names(who), time: TIMES[c.times[slot]!]! })),
        seen.length ? el('div', 'ge-chips', el('span', '', `${t('seenBy')}:`), ...seen.map((s) => button('ge-chip', `rep${s.id}`, () => choose(s.id), art(PLACE_ICONS[s.place]!, `ge-mini p${s.place}`), c.facts[s.id]!.by >= 0 ? names(c.facts[s.id]!.by) : ''))) : null,
        b);
    }
    return el('div', 'ge-reader quiet', el('p', 'ge-hint', t('pickHint')), el('p', 'ge-rule', `${t('rule1')} ${t('rule2')} ${t('rule3')}`));
  }

  function bookSheet(tab: 'grid' | 'notes'): HTMLElement {
    const r = run!;
    const tabs = el('div', 'ge-tabs', ...(['grid', 'notes'] as const).map((id) => {
      const n = id === 'notes' ? r.known.filter((k) => r.case.facts[k]!.kind !== 'alibi').length : 0;
      const b = button(`ge-tab${tab === id ? ' on' : ''}`, `tab-${id}`, () => { sheet = { kind: 'book', tab: id }; host.sound('page'); rebuild(); }, t(id), n ? el('em', '', String(n)) : null);
      b.setAttribute('aria-pressed', String(tab === id));
      return b;
    }));
    const veil = panel('ge-book', t('notebook'), tabs, tab === 'grid' ? grid(r) : notes(r));
    veil.querySelector('.ge-card')!.append(reader(r));
    return veil;
  }

  function accuseSheet(): HTMLElement {
    const r = run!, c = r.case;
    const pickRow = (cls: string, key: 'who' | 'place' | 'slot', values: number[], make: (v: number) => Child[], name: (v: number) => string): HTMLElement =>
      el('div', cls, ...values.map((v) => {
        const b = label(button(`ge-pick${choice[key] === v ? ' on' : ''}`, `${key}${v}`, () => { choice[key] = v; host.sound('tap'); rebuild(); }, ...make(v)), name(v));
        b.setAttribute('aria-pressed', String(choice[key] === v));
        return b;
      }));
    const ready = choice.who >= 0 && choice.place >= 0 && choice.slot >= 0;
    const go = button('ge-btn primary big', 'doaccuse', () => {
      const out = doAct([ACCUSE, choice.who, choice.place, choice.slot]);
      if (out) rebuild();
    }, ready ? t('accuseGo', { name: names(choice.who) }) : t('accusePick'));
    go.disabled = !ready;
    const veil = panel('ge-accuse', t('accuse'),
      el('h4', '', t('who')),
      pickRow('ge-picks faces', 'who', c.cast.map((_, i) => i), (p) => [face(c, p, 'calm', 58), el('span', '', names(p))], names),
      el('h4', '', t('where')),
      pickRow('ge-picks places', 'place', c.places, (p) => [art(PLACE_ICONS[p]!, `ge-icon p${p}`), el('span', '', placeName(p))], placeName),
      el('h4', '', t('when')),
      pickRow('ge-picks times', 'slot', c.times.map((_, i) => i), (s) => [el('strong', '', TIMES[c.times[s]!]!)], (s) => TIMES[c.times[s]!]!));
    veil.querySelector('.ge-card')!.append(el('div', 'ge-foot', go, el('p', 'ge-hint', t('accuseNote'))));
    return veil;
  }

  /** After a wrong accusation: the lie, and what stood against it. */
  function exposed(end: CaseEnd): HTMLElement {
    const c = end.case;
    const lie = c.alibi[c.solution.who]![c.solution.slot]!;
    // What the player heard comes first, then what the shortest proof uses.
    const rank = (id: number): number => (end.known.includes(id) ? 0 : c.proof.includes(id) ? 1 : 2);
    const best = (ids: number[], n: number): number[] => ids.sort((a, b) => rank(a) - rank(b)).slice(0, n);
    const against = best(c.facts.map((_, id) => id).filter((id) => id !== lie && contradicts(c, lie, id)), 2);
    const clues = best(c.proof.filter((id) => c.facts[id]!.by < 0 && !against.includes(id)), 3);
    const item = (id: number): HTMLElement => {
      const q = quote(c, id, c.facts[id]!.by < 0 ? 'clue' : '');
      q.append(el('small', 'ge-heard', t(end.known.includes(id) ? 'heard' : 'unheard')));
      return q;
    };
    return el('div', 'ge-exposed', el('h4', '', t('theLie')), item(lie), el('h4', '', t('exposedBy')), ...[...against, ...clues].map(item));
  }

  function sheetNode(): HTMLElement | null {
    if (!sheet || !run) return null;
    const c = run.case;
    switch (sheet.kind) {
      case 'person': return personSheet(sheet.who);
      case 'book': return bookSheet(sheet.tab);
      case 'accuse': return accuseSheet();
      case 'found':
        return panel('ge-found', t('found'),
          ...(sheet.ids.length ? sheet.ids.map((id) => quote(c, id, 'clue')) : [el('p', '', t('foundNothing'))]),
          button('ge-btn primary', 'ok', () => open(null), t('gotIt')));
      case 'clash': {
        const { right, learned, who } = sheet;
        return panel(`ge-clash ${right ? 'right' : 'wrong'}`, null,
          right ? face(c, who, 'nervous', 120) : null,
          deco(right ? (lang === 'tr' ? 'YAKALADIN!' : 'CAUGHT!') : (lang === 'tr' ? 'OLMADI' : 'NOT SO'), 'ge-head'),
          el('p', '', right ? (learned.length ? t('caughtNote', { name: names(who) }) : t('caughtNothing')) : t('missed')),
          ...learned.map((id) => quote(c, id)),
          right ? el('p', 'ge-bonus', `+${FIND_POINTS}`) : null,
          button('ge-btn primary', 'ok', () => open({ kind: 'book', tab: 'grid' }), t('gotIt')));
      }
      case 'how': return howCard(() => open(null));
    }
  }

  function howCard(close: () => void): HTMLElement {
    const box = el('div', 'ge-card ge-how', el('div', 'ge-scroll',
      el('h3', '', t('howTitle')), ...(['how1', 'how2', 'how3', 'how4'] as const).map((k) => el('p', '', t(k))),
      el('p', 'ge-rule', `${t('rule1')} ${t('rule2')} ${t('rule3')}`), el('p', 'ge-hint ge-keys', t('keys')),
      button('ge-btn primary', 'ok', close, t('gotIt'))));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    return el('div', 'ge-veil', box);
  }

  // ---- Briefing and telegrams ----
  function briefingCard(r: Run): HTMLElement {
    const c = r.case;
    return el('div', 'ge-veil soft', el('div', 'ge-card ge-telegram', el('div', 'ge-scroll',
      el('p', 'ge-stamp', t('briefHead')),
      el('p', 'ge-over', caseLabel(r)),
      deco((lang === 'tr' ? 'KAYIP!' : 'MISSING!'), 'ge-head'),
      el('p', 'ge-typed', t('brief', { item: ITEMS[c.item]![lang] })),
      el('ul', 'ge-rules', el('li', '', t('rule1')), el('li', '', t('rule2')), el('li', '', t('rule3'))),
      button('ge-btn primary big', 'begin', () => { briefing = false; host.sound('tap'); rebuild(); }, t('start')))));
  }

  /** Types the text out, ticking like a telegraph; a tap shows it all. */
  function typed(value: string): HTMLElement {
    const shown = el('span'), rest = el('span', 'ge-unseen', value);
    const p = el('p', 'ge-typed', shown, rest);
    if (telex.value !== value) telex = { value, n: 0 };
    let n = reducedMotion ? value.length : telex.n;
    const set = (): void => { telex.n = n; shown.textContent = value.slice(0, n); rest.textContent = value.slice(n); };
    set();
    clearInterval(typing);
    typing = window.setInterval(() => {
      n = Math.min(value.length, n + 3);
      set();
      host.sound('tick');
      if (n >= value.length) clearInterval(typing);
    }, 45);
    p.addEventListener('pointerdown', () => { n = value.length; set(); });
    return p;
  }

  function verdict(end: CaseEnd): Node[] {
    const c = end.case;
    return [
      el('div', 'ge-culprit', face(c, c.solution.who, 'caught', 132)),
      deco(t(end.solved ? 'solved' : 'failed'), 'ge-head'),
      el('p', 'ge-stamp', t('telegram')),
      typed(telegram(c, lang, end.solved, end.who)),
    ];
  }

  function endingCard(end: CaseEnd): HTMLElement {
    const tutorial = run?.mode === 'tutorial';
    const go = button('ge-btn primary big', 'next', () => {
      ending = null;
      if (tutorial) { host.play('endless'); return; }
      briefing = true;
      host.sound('page');
      rebuild();
    }, t(tutorial ? 'toRealCase' : 'next'));
    go.dataset.act = 'next';
    return el('div', 'ge-veil', el('div', 'ge-card ge-telegram', el('div', 'ge-scroll', ...verdict(end),
      end.solved ? null : exposed(end), el('p', 'ge-bonus', t('points', { n: end.points })), go,
      tutorial ? button('ge-btn', 'tomenu', () => { ending = null; host.menu(); }, t('menu')) : null)));
  }

  // ---- Screens ----
  function menuNodes(): Node[] {
    const title = el('div', 'ge-titles', ...t('title').split(' ').map((w) => deco(w, 'ge-logo')), el('p', 'ge-tagline', t('tagline')));
    const ticket = (cls: string, key: string, head: string, note: string, act: () => void): HTMLButtonElement =>
      button(`ge-ticket ${cls}`, key, act, el('strong', '', head), el('small', '', note));
    const { daily, endless } = menu;
    const d = ticket('ge-daily', 'daily', t('daily'), daily.state === 'done' ? t('dailyDone', { score: daily.score }) : daily.state === 'running' ? t('dailyGoOn', { time: clockText(daily.used) }) : t('dailyNote'), () => host.play('daily'));
    const e = ticket('ge-endless', 'endless', t('endless'), endless.running !== null ? t('endlessGoOn', { n: endless.running + 1 }) : endless.best > 0 ? t('endlessBest', { score: endless.best, n: endless.cases }) : t('endlessNote'), () => host.play('endless'));
    const first = menu.first ? ticket('ge-first', 'tutorial', t('tutorial'), t('tutorialNote'), () => host.play('tutorial')) : null;
    (first ?? d).dataset.act = 'play';
    const toggle = (key: 'sound' | 'motion', value: boolean, act: () => void): HTMLButtonElement => {
      const b = button('ge-chip', key, act, `${t(key)}: ${t(value ? 'on' : 'off')}`);
      b.setAttribute('aria-pressed', String(value));
      b.dataset.toggle = key;
      return b;
    };
    const unsent = menu.unsent;
    const owed = unsent ? button('ge-btn primary', 'pending', () => host.submitPending(unsent.mode), t('unsent', { score: unsent.score })) : null;
    const nav = el('nav', 'ge-menu', first ?? '', d, e, owed ?? '',
      el('div', 'ge-settings',
        button('ge-chip', 'how', () => { howOnMenu = true; rebuild(); }, t('how')),
        toggle('sound', !muted, host.toggleMute), toggle('motion', reducedMotion, host.toggleMotion),
        button('ge-chip', 'lang', () => host.lang(lang === 'tr' ? 'en' : 'tr'), lang === 'tr' ? 'English' : 'Türkçe'),
        menu.first ? null : button('ge-chip', 'tutorial', () => host.play('tutorial'), t('tutorial'))));
    return [title, nav, ...(howOnMenu ? [howCard(() => { howOnMenu = false; rebuild(); })] : [])];
  }

  function pausedNodes(): Node[] {
    const resume = button('ge-btn primary big', 'resume', host.resume, t('resume'));
    resume.dataset.act = 'resume';
    return [el('div', 'ge-veil', el('div', 'ge-card ge-pause', el('div', 'ge-scroll',
      deco(lang === 'tr' ? 'MOLA' : 'HALT', 'ge-head'), el('p', 'ge-over', t('paused')), el('p', 'ge-hint', t('pausedNote')),
      resume,
      run?.mode === 'endless' || run?.mode === 'tutorial' ? button('ge-btn', 'restart', host.restart, t(run.mode === 'endless' ? 'restartLine' : 'restartCase')) : null,
      button('ge-btn', 'tomenu', host.menu, t('menu')),
      el('p', 'ge-hint ge-keys', t('keys')))))];
  }

  function resultNodes(): Node[] {
    if (!result) return [];
    const state = result;
    const { end, mode, score, solved, submittable, record } = state;
    const stat = (name: string, value: string | number): HTMLElement => el('div', '', el('dt', '', name), el('dd', '', String(value)));
    const submit = submittable && score > 0
      ? button('ge-btn primary big', 'submit', () => {
        if (host.submit()) sent = true; else { state.submittable = false; expired = true; }
        rebuild();
      }, t(sent ? 'sent' : 'submit'))
      : null;
    if (submit) { submit.dataset.act = 'submit'; submit.disabled = sent; }
    const again = button('ge-btn', 'again', () => host.play('endless'), t(mode === 'endless' ? 'again' : 'endless'));
    again.dataset.act = 'again';
    const card = el('div', 'ge-card ge-telegram ge-result', el('div', 'ge-scroll',
      ...verdict(end), end.solved ? null : exposed(end),
      el('dl', 'ge-stats', stat(t('score'), score), mode === 'endless' ? stat(t('cases'), solved) : stat(t('timeLeft'), end.solved ? end.left : '–'), stat(t('finds'), end.finds)),
      record ? el('p', 'ge-record', t('record')) : null,
      expired ? el('p', 'ge-hint', t('expired')) : null),
      el('div', 'ge-foot', submit, el('div', 'ge-row', again, button('ge-btn', 'tomenu', host.menu, t('menu')))));
    return [el('div', 'ge-veil clear', card)];
  }

  function rebuild(): void {
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.key;
    const sheetId = sheet ? `${sheet.kind}${'tab' in sheet ? sheet.tab : ''}${'who' in sheet ? sheet.who : ''}` : '';
    const scrolled = layer.querySelector('.ge-scroll')?.scrollTop ?? 0;
    clearInterval(typing);
    root.dataset.screen = screen;
    const inGame = !!run && (screen === 'playing' || screen === 'paused');
    hud.hidden = !inGame;
    if (inGame) buildHud();
    hud.inert = screen !== 'playing' || !!sheet || briefing || !!ending;
    let nodes: Node[] = [];
    if (screen === 'menu') nodes = menuNodes();
    else if (screen === 'paused') nodes = pausedNodes();
    else if (screen === 'result') nodes = resultNodes();
    else if (screen === 'crashed' || screen === 'unsupported') nodes = [el('div', 'ge-veil', el('div', 'ge-card', el('p', '', t(screen))))];
    else {
      if (ending) nodes = [endingCard(ending)];
      else if (briefing && run) nodes = [briefingCard(run)];
      else { const s = sheetNode(); if (s) nodes = [s]; }
    }
    layer.replaceChildren(...nodes);
    if (sheetId && sheetId === lastSheet) {
      const scroll = layer.querySelector('.ge-scroll');
      if (scroll) { scroll.scrollTop = scrolled; layer.querySelector('.ge-veil')?.classList.add('still'); }
    }
    lastSheet = sheetId;
    const again = focused ? root.querySelector<HTMLButtonElement>(`[data-key="${focused}"]:not(:disabled)`) : null;
    if (again && !again.closest('[inert]')) again.focus({ preventScroll: true });
    // A card that has just opened takes the keyboard.
    else layer.querySelector<HTMLButtonElement>('[role=dialog] button:not(:disabled)')?.focus({ preventScroll: true });
  }

  return {
    setMenu(state: MenuState): void { menu = state; },
    setRun(next: Run | null, fresh: boolean, between: CaseEnd | null = null): void {
      run = next;
      sheet = null;
      picked = marking = null;
      cell = null;
      // A telegram that was on screen when the player left is shown again, then the briefing.
      ending = between;
      if (between) shownAt = performance.now();
      briefing = fresh;
      sent = false;
    },
    setResult(state: ResultState): void { result = state; shownAt = performance.now(); sent = state.sent; expired = false; },
    /** The host or the date changed what may be saved: no new result, no new guard time. */
    setSubmittable(on: boolean): void { if (result) { result.submittable = on; if (screen === 'result') rebuild(); } },
    setScreen(next: Screen): void {
      if (next !== screen) { howOnMenu = false; if (next === 'menu') sheet = null; }
      screen = next;
      rebuild();
    },
    refresh: rebuild,
    setLang(l: Lang): void { lang = l; document.documentElement.lang = l; rebuild(); },
    setMuted(m: boolean): void { muted = m; rebuild(); },
    setReducedMotion(on: boolean): void { reducedMotion = on; root.classList.toggle('calm', on); rebuild(); },
    /** The rectangle the carriage is drawn in, in CSS pixels. */
    stageBox(): Box { const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; },
    /** Moods for the passengers of the carriage in view. */
    moods(): Mood[] {
      if (!run) return [];
      const r = run;
      return r.case.seat.map((s, p): Mood | null => (s !== r.here ? null : r.finds.some((pair) => pair.some((id) => r.case.facts[id]!.by === p)) ? 'nervous' : 'calm'))
        .filter((m): m is Mood => m !== null);
    },
    /** Keyboard play; true when the key was used. */
    key(k: string): boolean {
      if (howOnMenu && k === 'escape') { howOnMenu = false; rebuild(); return true; }
      if (screen !== 'playing' || !run || ending) return false;
      if (k === 'escape') {
        if (marking !== null) { marking = picked = null; rebuild(); return true; }
        if (sheet) { open(null); return true; }
        return false;
      }
      if (briefing) return false;
      if (k >= '1' && k <= '5') { const place = run.case.places[Number(k) - 1]; if (place !== undefined) walk(place); }
      else if (k === 'n') open(sheet?.kind === 'book' ? null : { kind: 'book', tab: 'grid' });
      else if (k === 'a') open(sheet?.kind === 'accuse' ? null : { kind: 'accuse' });
      else if (k === 's' && !sheet && !run.searched.includes(run.here) && timeLeft(run) >= SEARCH_COST) search();
      else return false;
      return true;
    },
    /** True while a card covers the game. */
    get covered(): boolean { return !!sheet || briefing || !!ending; },
    destroy(): void { clearInterval(typing); root.replaceChildren(); },
  };
}

export type Ui = ReturnType<typeof createUi>;
