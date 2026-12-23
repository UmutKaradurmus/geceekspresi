# NIGHT EXPRESS / GECE EKSPRESİ

A deduction game on a 1930s night train. Something has vanished from a strongbox; six passengers tell you where they were; one of them is lying. Every case is generated from a seed and has exactly one provable answer.

**[Play it in your browser](https://www.umut-karadurmus.com/projects/geceekspresi)**

![Three passengers seated in a panelled railway carriage at night](docs/screenshot.jpg)

## How it plays

- Walk between carriages, ask passengers where they were at each hour, ask what they noticed, and search for clues.
- Everyone tells the truth, except the thief, who lies about where they were at the moment of the theft. The thief was alone with the strongbox then. Whoever names their company names all of it.
- Each question costs 15 minutes, a search 20 and each carriage you walk 5, so there is never time to ask everything. The notebook fills itself. Mark two statements that cannot both be true: if you are right, someone gets flustered and tells you one thing more; if not, you lose 15 minutes.
- The clock runs from 23.00 to 05.00 and moves only when you act. Name the person, the carriage and the time.

**Case of the day** is the same for everyone, one attempt. **The long line** gets harder case by case and ends at the first wrong accusation (20 cases at most). A short first case teaches the rules.

## Controls

| Device | Controls |
|---|---|
| Touch and mouse | Tap or click passengers, carriages, the notebook and the buttons |
| Keyboard | 1–5 carriages, N notebook, S search, A accuse, Esc to close or pause, P pause, M mute, Tab and Enter everywhere |

English and Turkish. Motion can be reduced from the menu; the system preference is respected.

## How it works

- `src/core` is pure and deterministic: seeded random numbers, no DOM, no clock.
- The generator deals a truth table, writes statements from it, adds the lie and then asks an exact solver which (thief, time, carriage) answers are still possible. A case is kept only when one is left and it cannot be reached from too few facts.
- A run is recorded as its list of actions, so a server can replay it and compute the score itself.
- Canvas 2D for the pictures, DOM for the interface, Web Audio for the sound. No runtime dependencies and no asset files.

## Commands

```sh
npm install
npm run dev
npm run check             # types, unit tests, build, verifier, size
npm run test:e2e -- --build   # real input in an installed Chrome or Edge
```

## Embedding

The page can run in an iframe. It posts `ready`, `gameover` and `submit` messages (`source: 'geceekspresi'`) to its parent and accepts `pause`, `resume`, `mute` and `host` (`target: 'geceekspresi'`) from the parent only. The submit button appears only after the host announces a leaderboard. `npm run build:verify` builds the replay verifier for the server.

## Licence

MIT, see [LICENSE](LICENSE).

## Türkçe

1930'ların gece treninde geçen bir akıl yürütme oyunu. Emanet kutusundan bir şey kaybolur; yolcular nerede olduklarını anlatır; yalnız hırsız, hırsızlık anı hakkında yalan söyler. İfadeleri topla, çelişkiyi yakala, kimi, hangi vagonda, saat kaçta olduğunu bildir. Her vakanın kanıtlanabilir tek bir cevabı vardır.
