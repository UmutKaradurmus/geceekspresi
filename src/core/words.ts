// Turkish suffixes and the names of everything that appears in a sentence.

export type Lang2 = 'tr' | 'en';

/** `say` is how the name is pronounced, for Turkish vowel harmony: "Colette" sounds like "kolet". */
/** `foreign` names keep a plain capital I, also in Turkish. */
export interface Name { tr: string; en: string; say?: string; job?: number; jobs?: readonly number[]; foreign?: true }

/** What a titled passenger may plausibly do (indices into JOBS). */
const NOBLE: readonly number[] = [0, 1, 3, 5, 6, 7, 10];

/** 0..13 women, 14..27 men (see generate.ts). */
export const NAMES: readonly Name[] = [
  { tr: 'Selma Hanım', en: 'Selma Hanım' },
  { tr: 'Madam Vera', en: 'Madame Vera' },
  { tr: 'Matmazel Colette', en: 'Mademoiselle Colette', say: 'kolet' },
  { tr: 'Leyla Hanım', en: 'Leyla Hanım' },
  { tr: 'Lady Ashby', en: 'Lady Ashby', say: 'eşbi', jobs: NOBLE },
  { tr: 'Signora Bellini', en: 'Signora Bellini', foreign: true },
  { tr: 'Nermin Hanım', en: 'Nermin Hanım' },
  { tr: 'Frau Adler', en: 'Frau Adler' },
  { tr: 'Prenses Olga', en: 'Princess Olga', jobs: NOBLE },
  { tr: 'Suzan Hanım', en: 'Suzan Hanım' },
  { tr: 'Madam Irina', en: 'Madame Irina', foreign: true },
  { tr: 'Miss Marlowe', en: 'Miss Marlowe', say: 'marlo', foreign: true },
  { tr: 'Feride Hanım', en: 'Feride Hanım' },
  { tr: 'Doña Inés', en: 'Doña Inés', say: 'ines', foreign: true },
  { tr: 'Kemal Bey', en: 'Kemal Bey' },
  { tr: 'Albay Rıza', en: 'Colonel Rıza', job: 12 },
  { tr: 'Doktor Nihat', en: 'Doctor Nihat', job: 13 },
  { tr: 'Kont Aleksi', en: 'Count Aleksi', jobs: NOBLE },
  { tr: 'Mösyö Durand', en: 'Monsieur Durand', say: 'düran' },
  { tr: 'Sir Percival', en: 'Sir Percival', say: 'pörsival', jobs: NOBLE, foreign: true },
  { tr: 'Herr Vogel', en: 'Herr Vogel', say: 'fogel' },
  { tr: 'Signor Conti', en: 'Signor Conti', say: 'konti', foreign: true },
  { tr: 'Cevdet Bey', en: 'Cevdet Bey' },
  { tr: 'Profesör Lorenz', en: 'Professor Lorenz', job: 7 },
  { tr: 'Kaptan Marek', en: 'Captain Marek', job: 14 },
  { tr: 'Baron Stahl', en: 'Baron Stahl', say: 'ştal', jobs: NOBLE },
  { tr: 'Mister Finch', en: 'Mister Finch', say: 'finç', foreign: true },
  { tr: 'Şevket Bey', en: 'Şevket Bey' },
];

export const JOBS: readonly Record<Lang2, string>[] = [
  { tr: 'antikacı', en: 'antique dealer' },
  { tr: 'opera sanatçısı', en: 'opera singer' },
  { tr: 'gazeteci', en: 'journalist' },
  { tr: 'romancı', en: 'novelist' },
  { tr: 'mücevherci', en: 'jeweller' },
  { tr: 'diplomat', en: 'diplomat' },
  { tr: 'piyanist', en: 'pianist' },
  { tr: 'arkeolog', en: 'archaeologist' },
  { tr: 'terzi', en: 'couturier' },
  { tr: 'sigorta müfettişi', en: 'insurance inspector' },
  { tr: 'ressam', en: 'painter' },
  { tr: 'ipek tüccarı', en: 'silk merchant' },
  { tr: 'emekli subay', en: 'retired officer' },
  { tr: 'cerrah', en: 'surgeon' },
  { tr: 'gemi kaptanı', en: 'sea captain' },
  { tr: 'tiyatro oyuncusu', en: 'stage actor' },
];

export const ITEMS: readonly Record<Lang2, string>[] = [
  { tr: 'Zümrüt gerdanlık', en: 'The emerald necklace' },
  { tr: 'Romanın tek müsveddesi', en: 'The only manuscript of a novel' },
  { tr: 'Cremona kemanı', en: 'The Cremona violin' },
  { tr: 'Altın cep saati', en: 'The gold pocket watch' },
  { tr: 'Mühürlü mektup', en: 'The sealed letter' },
  { tr: 'Elmas broş', en: 'The diamond brooch' },
  { tr: 'Gümüş müzik kutusu', en: 'The silver music box' },
  { tr: 'Eski hazine haritası', en: 'The old treasure map' },
  { tr: 'Yakut yüzük', en: 'The ruby ring' },
  { tr: 'Fildişi satranç şahı', en: 'The ivory chess king' },
];

export const PLACE_NAMES: readonly Record<Lang2, string>[] = [
  { tr: 'Furgon', en: 'Baggage Car' },
  { tr: 'Yeşil Yataklı', en: 'Green Sleeper' },
  { tr: 'Mavi Yataklı', en: 'Blue Sleeper' },
  { tr: 'Salon', en: 'Salon' },
  { tr: 'Yemekli Vagon', en: 'Dining Car' },
];
/** As written inside a sentence. */
export const PLACE_IN_TEXT: readonly Record<Lang2, string>[] = [
  { tr: 'furgon', en: 'the baggage car' },
  { tr: 'yeşil yataklı', en: 'the green sleeper' },
  { tr: 'mavi yataklı', en: 'the blue sleeper' },
  { tr: 'salon', en: 'the salon' },
  { tr: 'yemekli vagon', en: 'the dining car' },
];

export const SCENTS: readonly Record<Lang2, string>[] = [
  { tr: 'lavanta', en: 'lavender' },
  { tr: 'menekşe', en: 'violet' },
  { tr: 'sandal ağacı', en: 'sandalwood' },
];
export const POCKETS: readonly Record<Lang2, string>[] = [
  { tr: 'nane şekeri', en: 'peppermints' },
  { tr: 'karanfil', en: 'cloves' },
  { tr: 'lokum', en: 'Turkish delight' },
];

// ---- Suffixes ----

export type Suffix = 'acc' | 'dat' | 'gen' | 'loc' | 'abl' | 'com';

const VOWELS = 'aeıioöuü';
const HARD = 'fstkçşhp';

/** tr-TR lower case without relying on the platform's locale tables. */
export const trLower = (s: string): string => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
export function capital(s: string, lang: Lang2): string {
  const first = s.charAt(0);
  return (lang === 'tr' && first === 'i' ? 'İ' : first.toUpperCase()) + s.slice(1);
}
export function trUpper(s: string): string {
  return s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}

function lastVowel(sound: string): string {
  for (let i = sound.length - 1; i >= 0; i--) {
    const ch = sound.charAt(i);
    if (VOWELS.includes(ch)) return ch;
  }
  return 'e';
}

/** The ending that `sound` takes (without apostrophe). */
export function ending(sound: string, kind: Suffix): string {
  const s = trLower(sound);
  const v = lastVowel(s);
  const last = s.charAt(s.length - 1);
  const open = VOWELS.includes(last);
  const two = 'aı'.includes(v) || 'ou'.includes(v) ? 'a' : 'e';
  const four = 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü';
  const d = HARD.includes(last) ? 't' : 'd';
  switch (kind) {
    case 'acc': return (open ? 'y' : '') + four;
    case 'dat': return (open ? 'y' : '') + two;
    case 'gen': return (open ? 'n' : '') + four + 'n';
    case 'loc': return d + two;
    case 'abl': return d + two + 'n';
    case 'com': return (open ? 'y' : '') + 'l' + two;
  }
}

/** A proper name with its suffix: Selma'yı, Kemal Bey'in. */
export function nameWith(name: number, kind: Suffix): string {
  const n = NAMES[name]!;
  return `${n.tr}’${ending(n.say ?? n.tr, kind)}`;
}

/** A common noun with its suffix: salonda, yemekli vagondan. */
export function nounWith(word: string, kind: Suffix): string {
  return word + ending(word, kind);
}

/** "salondaydım", "yataklıdaydı": locative plus the past copula. */
export function wasIn(word: string, person: 'I' | 'they'): string {
  const loc = nounWith(word, 'loc');
  const i = lastVowel(loc) === 'a' ? 'ı' : 'i';
  return `${loc}yd${i}${person === 'I' ? 'm' : ''}`;
}

/** The separate word "de/da" (also). */
export function also(afterSound: string): 'de' | 'da' {
  return 'aıou'.includes(lastVowel(trLower(afterSound))) ? 'da' : 'de';
}

export function list(items: string[], lang: Lang2): string {
  if (items.length <= 1) return items[0] ?? '';
  const and = lang === 'tr' ? (items.length === 2 ? ' ile ' : ' ve ') : ' and ';
  return `${items.slice(0, -1).join(', ')}${and}${items[items.length - 1]}`;
}

/** Turkish clock times with their endings (the ending follows how the number is read aloud). */
export const TR_AT = ['21.00’de', '21.30’da', '22.00’de', '22.30’da'] as const;
export const TR_UNTIL = ['21.00’e', '21.30’a', '22.00’ye', '22.30’a'] as const;

/** A passenger's name in capitals, for headlines. */
export function upperName(name: number, lang: Lang2): string {
  const n = NAMES[name]!;
  return lang === 'en' ? n.en.toUpperCase() : n.foreign ? n.tr.toUpperCase() : trUpper(n.tr);
}
