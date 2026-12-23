// Tests of this game's own controls and rules, with real mouse, touch and keyboard input.
import assert from 'node:assert/strict';
import { open, pause, screen, snapshot, start, waitFor } from './helpers.mjs';

const PHONE = { width: 390, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const sel = (key) => `[data-key="${key}"]`;
/** A panel may be drawn again between finding a button and pressing it: look for it once more then. */
const press = async (page, key, how) => {
  for (let i = 0; ; i++) {
    try { await (await page.waitForSelector(`${sel(key)}:not(:disabled)`, { visible: true }))[how](); return; } catch (error) { if (i === 4 || !/detached|not clickable/i.test(error.message)) throw error; }
  }
};
const click = (page, key) => press(page, key, 'click');
const tap = (page, key) => press(page, key, 'tap');
const exists = async (page, key) => !!(await page.$(sel(key)));

/** Who or what holds fact `id`. */
function source(c, id) {
  for (let p = 0; p < c.cast.length; p++) {
    const slot = c.alibi[p].indexOf(id);
    if (slot >= 0) return { who: p, slot };
    if (c.notice[p] === id) return { who: p, slot: null };
  }
  return { place: c.search.findIndex((ids) => ids.includes(id)) };
}

/** Collects one fact the way a player would: walk, then ask or search. */
async function collect(page, press, id) {
  const run = await snapshot(page);
  if (run.known.includes(id)) return;
  const c = run.case, s = source(c, id);
  const place = s.place ?? c.seat[s.who];
  if (place !== run.here) await press(page, `car${place}`);
  if (s.place !== undefined) {
    await press(page, 'search');
    await press(page, 'ok');
  } else {
    await press(page, `seat${s.who}`);
    await press(page, s.slot === null ? 'notice' : `ask${s.slot}`);
    await press(page, 'close');
  }
}

async function accuse(page, press, who, place, slot) {
  await press(page, 'accuse');
  await press(page, `who${who}`);
  await press(page, `place${place}`);
  await press(page, `slot${slot}`);
  await press(page, 'doaccuse');
}

export default [
  {
    name: 'mouse: the first case is taught and solved by clicking',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await page.click('[data-act=play]');
      await screen(page, 'playing');
      await click(page, 'begin');
      const c = (await snapshot(page)).case;
      assert.equal(c.cast.length, 3);
      assert.ok(await page.$('.ge-tip'), 'a first tip');
      for (const id of c.proof) await collect(page, click, id);
      const { who, place, slot } = c.solution;
      await accuse(page, click, who, place, slot);
      await page.waitForSelector(sel('next'), { visible: true });
      assert.equal((await snapshot(page)).last.solved, true);
      await pause(600);
      await click(page, 'next');
      await waitFor(page, 'a real case', () => window.__game.snapshot()?.mode === 'endless');
    },
  },
  {
    name: 'mouse: a marked contradiction pays out, a wrong one costs time',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await start(page, 'daily');
      const c = (await snapshot(page)).case;
      const lie = c.alibi[c.solution.who][c.solution.slot];
      // Someone who looked into the claimed carriage, or sat in it, at that moment.
      const partner = [...c.alibi.flat(), ...c.notice].find((id) => {
        const f = c.facts[id];
        if (id === lie || f.slot !== c.solution.slot) return false;
        return (f.kind === 'empty' && f.place === c.claim) || (f.kind === 'alibi' && f.place === c.claim);
      });
      await collect(page, click, lie);
      await collect(page, click, partner);
      const open_ = async (id) => {
        const s = source(c, id);
        if (s.slot === null) { await click(page, 'tab-notes'); await click(page, `note${id}`); }
        else { await click(page, 'tab-grid'); await click(page, `c${s.who}-${s.slot}`); }
      };
      await click(page, 'book');
      await open_(lie);
      await click(page, 'mark');
      await open_(partner);
      const before = (await snapshot(page)).known.length;
      await click(page, 'confirm');
      await page.waitForSelector('.ge-clash.right', { visible: true });
      const run = await snapshot(page);
      assert.equal(run.finds.length, 1);
      assert.equal(run.known.length, before + 1);
    },
  },
  {
    name: 'touch: walk, search and accuse wrongly; the finger does not fall through the result',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      await page.setViewport(PHONE);
      await open(ctx, { lang: 'tr' });
      await tap(page, 'daily');
      await screen(page, 'playing');
      await tap(page, 'begin');
      const c = (await snapshot(page)).case;
      const { who, place, slot } = c.solution;
      for (const id of c.search[place]) await collect(page, tap, id);
      assert.deepEqual((await snapshot(page)).known, c.search[place]);
      await accuse(page, tap, (who + 1) % c.cast.length, place, slot);
      await screen(page, 'result');
      // At once after the accusation nothing on the result may react.
      const menu = await page.$(sel('tomenu'));
      await menu.evaluate((b) => b.click());
      assert.equal(await page.evaluate(() => window.__game.screen), 'result');
      await pause(600);
      await tap(page, 'tomenu');
      await screen(page, 'menu');
      // The day's one attempt is kept: the ticket shows the result again.
      await page.reload({ waitUntil: 'load' });
      await screen(page, 'menu');
      await tap(page, 'daily');
      await screen(page, 'result');
    },
  },
  {
    name: 'keyboard: carriages, notebook, search, pause and mute',
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await start(page, 'daily');
      const places = (await snapshot(page)).case.places;
      for (let i = 0; i < places.length; i++) {
        await page.keyboard.press(String(i + 1));
        assert.equal((await snapshot(page)).here, places[i]);
      }
      await page.keyboard.press('s');
      await page.waitForSelector('.ge-found', { visible: true });
      await page.keyboard.press('Escape');
      assert.equal(await page.$('.ge-found'), null);
      await page.keyboard.press('n');
      await page.waitForSelector('.ge-book', { visible: true });
      // The card takes the keyboard.
      assert.ok(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')));
      await page.keyboard.press('Escape');
      await page.keyboard.press('a');
      await page.waitForSelector('.ge-accuse', { visible: true });
      await page.keyboard.press('p');
      await screen(page, 'paused');
      await page.keyboard.press('p');
      await screen(page, 'playing');
      await page.keyboard.press('m');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('geceekspresi:settings')).muted), true);
    },
  },
  {
    name: 'two tabs: the older one follows the finished daily instead of overwriting it',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await click(page, 'daily');
      await click(page, 'begin');
      // The other tab plays the same day to its end, through the same storage.
      const other = await page.browserContext().newPage();
      await other.goto(page.url(), { waitUntil: 'load' });
      await click(other, 'daily');
      await click(other, 'begin').catch(() => {});
      const c = (await snapshot(other)).case;
      await accuse(other, click, c.solution.who, c.solution.place, c.solution.slot);
      await screen(other, 'result');
      const kept = await other.evaluate(() => localStorage.getItem('geceekspresi:daily'));
      await other.close();
      await page.bringToFront();
      // Blur may have paused this tab meanwhile.
      if (await page.evaluate(() => window.__game.screen) === 'paused') await click(page, 'resume');
      await page.keyboard.press('s');
      await screen(page, 'result');
      assert.equal(await page.evaluate(() => localStorage.getItem('geceekspresi:daily')), kept);
    },
  },
  {
    name: 'a lost case shows the lie; an unsent score waits in the menu until it is sent',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      // A tiny host page, so that the game has a parent to talk to.
      await open(ctx);
      const url = page.url();
      await page.evaluate((src) => {
        window.posted = [];
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99';
        addEventListener('message', (e) => {
          window.posted.push(e.data);
          if (e.data.type === 'ready') frame.contentWindow.postMessage({ target: 'geceekspresi', type: 'host', leaderboard: true }, '*');
        });
        frame.src = src;
        document.body.append(frame);
      }, url);
      const frame = await (await page.waitForSelector('iframe')).contentFrame();
      await frame.waitForFunction(() => window.__game?.screen === 'menu');
      await frame.evaluate(() => { window.__game.start('endless', 3); window.__game.autoplay(); });
      await pause(600);
      assert.ok(await frame.$('.ge-exposed .ge-quote'), 'the lie is shown');
      await (await frame.waitForSelector(sel('tomenu'))).click();
      await (await frame.waitForSelector(sel('pending'), { visible: true })).click();
      await page.waitForFunction(() => window.posted.some((m) => m.type === 'submit'));
      assert.equal(await frame.$(sel('pending')), null);
    },
  },
  {
    name: 'reload between two cases: the telegram and the briefing are still shown',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await click(page, 'endless');
      await click(page, 'begin');
      const c = (await snapshot(page)).case;
      for (const id of c.proof) await collect(page, click, id);
      await accuse(page, click, c.solution.who, c.solution.place, c.solution.slot);
      await page.waitForSelector(sel('next'), { visible: true });
      await page.reload({ waitUntil: 'load' });
      await screen(page, 'menu');
      await click(page, 'endless');
      await page.waitForSelector(sel('next'), { visible: true });
      await pause(600);
      await click(page, 'next');
      await page.waitForSelector(sel('begin'), { visible: true });
    },
  },
  {
    name: 'a daily left unfinished over midnight can still be finished; names sit the same after a reload',
    timeout: 25000,
    async run(ctx) {
      const { page } = ctx;
      // A clock that can be set: the page starts ten minutes before midnight UTC.
      await page.evaluateOnNewDocument(() => {
        const RealDate = Date;
        const at = () => Number(sessionStorage.getItem('now')) || RealDate.parse('2026-03-01T23:50:00Z');
        window.Date = class extends RealDate {
          constructor(...a) { super(...(a.length ? a : [at()])); }
          static now() { return at(); }
        };
      });
      await open(ctx);
      await click(page, 'daily');
      await click(page, 'begin');
      const first = await snapshot(page);
      const here = first.case.seat.findIndex((s) => s === first.here);
      await click(page, `seat${here}`);
      await click(page, 'ask0');
      await click(page, 'close');
      const seats = () => page.evaluate(() => [...document.querySelectorAll('.ge-seat')].map((e) => [e.style.left, e.style.top, e.style.height]));
      const before = await seats();
      await page.evaluate(() => sessionStorage.setItem('now', String(Date.parse('2026-03-02T00:20:00Z'))));
      await page.reload({ waitUntil: 'load' });
      await screen(page, 'menu');
      await click(page, 'daily');
      await screen(page, 'playing');
      assert.equal((await snapshot(page)).seed, first.seed, 'yesterday, still open');
      assert.deepEqual(await seats(), before);
      await page.evaluate(() => sessionStorage.setItem('now', String(Date.parse('2026-03-02T01:30:00Z'))));
      await page.reload({ waitUntil: 'load' });
      await screen(page, 'menu');
      await click(page, 'daily');
      await screen(page, 'playing');
      assert.notEqual((await snapshot(page)).seed, first.seed, 'too late: today');
    },
  },
  {
    name: 'a closed tab loses nothing: the long line carries on where it was',
    async run(ctx) {
      const { page } = ctx;
      await open(ctx);
      await click(page, 'endless');
      await screen(page, 'playing');
      await click(page, 'begin');
      const first = await snapshot(page);
      const here = first.case.seat.findIndex((s) => s === first.here);
      await click(page, `seat${here}`);
      await click(page, 'ask0');
      await page.reload({ waitUntil: 'load' });
      await screen(page, 'menu');
      await click(page, 'endless');
      await screen(page, 'playing');
      const again = await snapshot(page);
      assert.equal(again.seed, first.seed);
      assert.equal(again.used, 15);
      assert.equal(again.known.length, 1);
      assert.equal(await exists(page, 'begin'), false, 'no briefing for a case already begun');
    },
  },
];
