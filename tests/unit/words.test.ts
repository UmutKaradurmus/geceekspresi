import { describe, expect, it } from 'vitest';
import { generate } from '../../src/core/generate';
import { lettering } from '../../src/core/lettering';
import { sentence, telegram } from '../../src/core/text';
import { also, capital, ending, list, NAMES, nameWith, nounWith, PLACE_IN_TEXT, trUpper, upperName, wasIn } from '../../src/core/words';
import { text } from '../../src/ui/strings';

const name = (tr: string): number => NAMES.findIndex((n) => n.tr === tr);

describe('Turkish suffixes', () => {
  it('follow vowel harmony and buffer letters on names', () => {
    expect(nameWith(name('Selma Hanım'), 'acc')).toBe('Selma Hanım’ı');
    expect(nameWith(name('Selma Hanım'), 'gen')).toBe('Selma Hanım’ın');
    expect(nameWith(name('Kemal Bey'), 'dat')).toBe('Kemal Bey’e');
    expect(nameWith(name('Kemal Bey'), 'gen')).toBe('Kemal Bey’in');
    expect(nameWith(name('Signora Bellini'), 'acc')).toBe('Signora Bellini’yi');
    expect(nameWith(name('Prenses Olga'), 'com')).toBe('Prenses Olga’yla');
    expect(nameWith(name('Albay Rıza'), 'acc')).toBe('Albay Rıza’yı');
    expect(nameWith(name('Doktor Nihat'), 'loc')).toBe('Doktor Nihat’ta');
    expect(ending('Selma', 'acc')).toBe('yı');
    expect(ending('Selma', 'gen')).toBe('nın');
  });

  it('go by pronunciation for foreign names', () => {
    expect(nameWith(name('Matmazel Colette'), 'acc')).toBe('Matmazel Colette’i');
    expect(nameWith(name('Miss Marlowe'), 'gen')).toBe('Miss Marlowe’nun');
    expect(nameWith(name('Lady Ashby'), 'acc')).toBe('Lady Ashby’yi');
    expect(nameWith(name('Mister Finch'), 'dat')).toBe('Mister Finch’e');
    expect(nameWith(name('Mösyö Durand'), 'acc')).toBe('Mösyö Durand’ı');
    expect(nameWith(name('Sir Percival'), 'gen')).toBe('Sir Percival’ın');
  });

  it('put the carriages in the right case', () => {
    const tr = PLACE_IN_TEXT.map((p) => p.tr);
    expect(tr.map((w) => nounWith(w, 'loc'))).toEqual(['furgonda', 'yeşil yataklıda', 'mavi yataklıda', 'salonda', 'yemekli vagonda']);
    expect(tr.map((w) => nounWith(w, 'dat'))).toEqual(['furgona', 'yeşil yataklıya', 'mavi yataklıya', 'salona', 'yemekli vagona']);
    expect(tr.map((w) => nounWith(w, 'gen'))).toEqual(['furgonun', 'yeşil yataklının', 'mavi yataklının', 'salonun', 'yemekli vagonun']);
    expect(tr.map((w) => wasIn(w, 'I'))).toEqual(['furgondaydım', 'yeşil yataklıdaydım', 'mavi yataklıdaydım', 'salondaydım', 'yemekli vagondaydım']);
    expect(wasIn('salon', 'they')).toBe('salondaydı');
  });

  it('keep foreign names free of Turkish capitals', () => {
    expect(upperName(name('Sir Percival'), 'tr')).toBe('SIR PERCIVAL');
    expect(upperName(name('Miss Marlowe'), 'tr')).toBe('MISS MARLOWE');
    expect(upperName(name('Signor Conti'), 'tr')).toBe('SIGNOR CONTI');
    expect(upperName(name('Nermin Hanım'), 'tr')).toBe('NERMİN HANIM');
    expect(upperName(name('Cevdet Bey'), 'en')).toBe('CEVDET BEY');
  });

  it('join lists, choose de/da and capitalise the dotted i', () => {
    expect(list(['A', 'B'], 'tr')).toBe('A ile B');
    expect(list(['A', 'B', 'C'], 'tr')).toBe('A, B ve C');
    expect(list(['A', 'B', 'C'], 'en')).toBe('A, B and C');
    expect(also('Selma Hanım')).toBe('da');
    expect(also('Kemal Bey')).toBe('de');
    expect(capital('içeride', 'tr')).toBe('İçeride');
    expect(trUpper('istiklal ışık')).toBe('İSTİKLAL IŞIK');
  });
});

describe('sentences', () => {
  it('are complete, capitalised and unbroken in both languages for many cases', () => {
    for (let seed = 0; seed < 60; seed++) {
      const c = generate(seed, seed % 6);
      for (const lang of ['tr', 'en'] as const) {
        const all = [...c.facts.map((_, id) => sentence(c, id, lang)), telegram(c, lang, true, c.solution.who), telegram(c, lang, false, (c.solution.who + 1) % c.cast.length)];
        for (const s of all) {
          expect(s).not.toMatch(/[{}]|undefined|null|NaN|  |Ã|Ä|Å/);
          expect(s).toMatch(/[.!?”]$/);
          expect(s.charAt(0)).toBe(capital(s.charAt(0), lang));
          expect(s, s).not.toMatch(/[.!?] [a-zçğıöşü]/);
        }
      }
    }
  });

  it('have both languages for every interface string', () => {
    expect(text('tr', 'brief', { item: 'Yakut yüzük' })).toContain('Yakut yüzük');
    expect(text('en', 'min', { n: 5 })).toBe('5 min');
  });

  it('can letter every headline', () => {
    for (const s of ['GECE EKSPRESİ', 'NIGHT EXPRESS', 'VAKA ÇÖZÜLDÜ', 'SİSE KARIŞTI', 'CASE CLOSED', 'INTO THE FOG', 'KAYIP!', 'MISSING!', 'YAKALADIN!', 'CAUGHT!', 'OLMADI', 'NOT SO', 'MOLA', 'HALT', ...NAMES.flatMap((n) => [trUpper(n.tr), n.en.toUpperCase()])]) {
      const known = [...s].every((ch) => ch === ' ' || lettering(ch).width > 0);
      expect(known, s).toBe(true);
    }
  });
});
