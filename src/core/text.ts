// What people say. Every template is a whole sentence, so grammar never depends on gluing clauses together.
import { contradicts } from './solver';
import { TIMES, type Case, type Fact } from './types';
import {
  also, capital, ITEMS, list, NAMES, nameWith, nounWith, PLACE_IN_TEXT, POCKETS, SCENTS, TR_AT, TR_UNTIL, wasIn, type Lang2,
} from './words';

type Slots = Record<string, string>;
const fill = (template: string, v: Slots): string => template.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

/** Six characters: haughty, nervous, clipped, chatty, precise, dreamy. [alone, with company] */
const TR_ALIBI: readonly [string[], string[]][] = [
  [['{Ts} {Yd}, hem de tek başıma. Bu kadarı yeterli olmalı.', 'Merak ediyorsanız: {T} {Yd}. Yalnızdım; yanımda kimseyi çekemezdim.'],
    ['{Ts} {Yd}. {WD} oradaydı, mecburen katlandım.', '{Ts} elbette {Yd}. {W} beni görmüştür; beni fark etmemek mümkün değil.']],
  [['Ben mi? {Ts}... {Yd}. Yapayalnızdım, yemin ederim.', 'Şey, {T} {Yd}. Kimse yoktu. Keşke biri olsaydı.'],
    ['{Ts} {Yd}, evet, evet. {WD} oradaydı, sorabilirsiniz.', 'Bir dakika... {T} {Yd}. Yanımda {W} vardı. Başka kimse yoktu.']],
  [['{T}: {Y}. Yalnız.', '{Ts} {Yd}. Tek başıma. Nokta.'],
    ['{T}: {Y}. Yanımda {W}. Hepsi bu.', '{Ts} {Yd}. Kayda geçsin: {WD} oradaydı.']],
  [['Ah, {Ts} mı? {Yd}! Bir başıma, konuşacak tek kişi bile yok, düşünün.', '{T} {Yd}, kendi kendime söylenip durdum. Başka kimse yoktu.'],
    ['{Ts} {Yd}, ne sohbetti ama! {WD} oradaydı.', 'Canım, {T} {Yd} tabii. {WD} yanımdaydı; lafın ardı kesilmedi.']],
  [['Not defterime göre {T} {Yd}. Yanımda kimse bulunmuyordu.', 'Kesin konuşayım: {Ts} {Yd} ve yalnızdım.'],
    ['Saatime baktım: {T} {Yd}. Orada ayrıca {W} bulunuyordu.', '{Ts} {Yd}. Şunu da kaydedeyim: {WD} oradaydı.']],
  [['{Ts} {Yd}; ay ışığı ve ben, başka kimse.', '{T} {Yd}, tek başıma. Rayların şarkısını dinliyordum.'],
    ['{Ts} {Yd}. {WD} oradaydı, lambanın altında.', 'Hatırlıyorum: {T} {Yd}, {WD} yanı başımda.']],
];

const EN_ALIBI: readonly [string[], string[]][] = [
  [['At {T} I was {at}, quite alone. That ought to suffice.', 'If you must know, I was {at} at {T}. I was alone; I could not have borne company.'],
    ['At {T} I was {at}. So {was} {W}; one endures.', 'At {T} I was {at}, naturally. {W} will have seen me. One does not miss me.']],
  [['Me? At {T}? I was {at}. All by myself, I swear.', 'Well, at {T} I was {at}. Nobody else was. I wish somebody had been.'],
    ['At {T} I was {at}, yes, yes. {W} {was} there, ask them.', 'One moment... {T}. I was {at}, with {W}. No one else.']],
  [['{T}. In {bare}. Alone.', 'At {T} I was {at}. By myself. Full stop.'],
    ['{T}. In {bare}. With {W}. That is all.', 'At {T} I was {at}. Also present: {W}. Nothing further.']],
  [['Oh, {T}? I was {at}! Not a soul to talk to, imagine.', 'At {T} I was {at}, chattering to myself. Nobody else was there to hear it.'],
    ['At {T} I was {at}, and what a chat! {W} {was} there too.', 'My dear, at {T} I was {at}, of course. So {was} {W}; we never drew breath.']],
  [['According to my notes, at {T} I was {at}. No one else was present.', 'To be exact: at {T} I was {at}, and I was alone.'],
    ['I checked my watch: {T}, and I was {at}. Also present: {W}.', 'At {T} I was {at}. I should record that {W} {was} there as well.']],
  [['At {T} I was {at}; the moonlight and I, no one else.', 'I was {at} at {T}, on my own, listening to the rails.'],
    ['At {T} I was {at}. {W} {was} there, under the lamp.', 'I remember it: {T}, {at}, and {W} close by.']],
];

/** How each character leads into something they noticed. */
const TR_LEAD = ['Madem ısrar ediyorsunuz: ', 'Belki önemsizdir ama... ', 'Rapor: ', 'Aa, size anlatmadım mı? ', 'Bir gözlemim var. ', 'Tuhaf bir an kaldı aklımda. '];
const EN_LEAD = ['Since you insist: ', 'It may be nothing, but... ', 'Report: ', 'Oh, did I not tell you? ', 'I did observe one thing. ', 'One moment stayed with me. '];

type ObsKind = 'empty' | 'saw' | 'hat' | 'there' | 'gone';
// What somebody noticed is told as knowledge, not as a walk they took: their own alibi puts them elsewhere.
const TR_OBS: Record<ObsKind, string[]> = {
  empty: ['{Ts} {Y} kimsecikler yoktu; bundan eminim.', '{T} {Y} tek bir kişi bile yoktu, içim rahat söylüyorum.'],
  saw: ['{Ts} {X} {Y} oturuyordu; bundan eminim.', '{T} {X} {Y} bulunuyordu; şüpheniz olmasın.'],
  hat: ['{Ts} {Y} şapkalı biri vardı; kim olduğunu bilmiyorum.', '{T} {Y} şapkalı biri bulunuyordu; kim olduğunu söyleyemem ama şapkasından eminim.'],
  there: ['{Ts} emanet henüz yerli yerindeydi; hırsızlık daha sonra olmuş.', '{T} kutu daha boşaltılmamıştı, buna kefilim.'],
  gone: ['{Ts} emanet kutusu çoktan boştu; hırsızlık daha önce olmuş.', '{T} kutu artık boştu: her kimse, daha erken davranmış. Buna kefilim.'],
};
const EN_OBS: Record<ObsKind, string[]> = {
  empty: ['At {T} there was not a soul in {bare}; I am sure of it.', 'At {T}, {bare} stood perfectly empty. Take my word for it.'],
  saw: ['At {T} {X} was sitting in {bare}; I am quite sure.', '{X} was in {bare} at {T}. Take my word for it.'],
  hat: ['At {T} somebody in a hat was in {bare}; who, I cannot say.', 'There was a hat on somebody in {bare} at {T}. That much I know, but not whose face was under it.'],
  there: ['At {T} the strongbox had not yet been touched; the theft came later.', 'The thing was still in the strongbox at {T}. I can vouch for that.'],
  gone: ['At {T} the strongbox was already empty, so the theft came earlier. I am sure of it.', 'By {T} it was too late: the box had been emptied some time before. I can vouch for that.'],
};

const pickOf = <T>(list_: readonly T[], seed: number, id: number): T => list_[(Math.imul(seed ^ (id + 7), 0x2c1b3c6d) >>> 8) % list_.length]!;

export const personName = (c: Case, p: number, lang: Lang2): string => NAMES[c.cast[p]!.name]![lang];

function mates(c: Case, mask: number, lang: Lang2): string[] {
  return c.cast.map((_, p) => p).filter((p) => mask & 1 << p).map((p) => personName(c, p, lang));
}

const sentenceCase = (s: string, lang: Lang2): string => s.split(/(?<=[.!?] )/).map((x) => capital(x, lang)).join('');

/** The sentence of one fact, as heard or found. */
export function sentence(c: Case, id: number, lang: Lang2): string {
  const f = c.facts[id]!;
  const tr = lang === 'tr';
  if (f.kind === 'scene') {
    return tr
      ? `Kadife kaplı emanet kutusu burada, kapağı açık. ${ITEMS[c.item]![lang]} tam bu vagondan alınmış.`
      : `Here lies the velvet strongbox, lid open. ${ITEMS[c.item]![lang]} was taken from this very carriage.`;
  }
  if (f.kind === 'trace') {
    if (f.cat === 0) return tr ? `Kutunun başında belli belirsiz bir ${SCENTS[f.value]!.tr} kokusu var. Hırsızın kokusu.` : `A faint scent of ${SCENTS[f.value]!.en} hangs over the box. The thief wore it.`;
    const tr_ = ['Halıda buruşmuş bir nane şekeri kâğıdı: hırsızın cebinden düşmüş.', 'Halıda ezilmiş bir karanfil tanesi: hırsız karanfil çiğniyor.', 'Kadifede pudra şekeri izi: hırsızın parmaklarında lokum varmış.'];
    const en_ = ['A crumpled peppermint paper on the carpet: it dropped from the thief’s pocket.', 'A crushed clove on the carpet: the thief chews them.', 'Powdered sugar on the velvet: the thief had been eating Turkish delight.'];
    return (tr ? tr_ : en_)[f.value]!;
  }
  if (f.by < 0 && (f.kind === 'there' || f.kind === 'gone')) {
    const t = c.times[f.slot]!;
    if (tr) return f.kind === 'there' ? `Kondüktörün tur defteri: “${TIMES[t]} turu: emanet yerinde, kilit sağlam.”` : `Kondüktörün tur defteri: “${TIMES[t]} turu: emanet kutusu açık, çoktan boşaltılmış!”`;
    return f.kind === 'there' ? `The conductor’s round book: “${TIMES[t]} round: strongbox locked, all in order.”` : `The conductor’s round book: “${TIMES[t]} round: strongbox open, already emptied!”`;
  }
  const speaker = c.cast[f.by]!;
  const t = c.times[f.slot]!;
  const place = 'place' in f ? PLACE_IN_TEXT[f.place]![lang] : '';
  const v: Slots = tr
    ? {
      T: TR_AT[t]!, TU: TR_UNTIL[t]!, Ts: `${TIMES[t]} sularında`,
      Y: place && nounWith(place, 'loc'), Ya: place && nounWith(place, 'dat'), Yn: place && nounWith(place, 'gen'), Yd: place && wasIn(place, 'I'),
    }
    : { T: TIMES[t]!, at: `in ${place}`, bare: place };
  if (f.kind === 'alibi') {
    const who = mates(c, f.mates, lang);
    const names = list(who, lang);
    v.W = names;
    v.was = who.length > 1 ? 'were' : 'was';
    if (tr && who.length) {
      const last = c.cast.filter((_, p) => f.mates & 1 << p).pop()!;
      v.WD = `${names} ${also(NAMES[last.name]!.say ?? NAMES[last.name]!.tr)}`;
    }
    const [alone, company] = (tr ? TR_ALIBI : EN_ALIBI)[speaker.voice]!;
    return sentenceCase(fill(pickOf(who.length ? company : alone, c.seed, id), v), lang);
  }
  if (f.kind === 'saw') {
    v.X = personName(c, f.who, lang);
    if (tr) v.Xi = nameWith(c.cast[f.who]!.name, 'acc');
  }
  const body = fill(pickOf((tr ? TR_OBS : EN_OBS)[f.kind], c.seed, id), v);
  return `${(tr ? TR_LEAD : EN_LEAD)[speaker.voice]}${capital(body, lang)}`;
}

/** The id of the culprit's lie. */
export const lieId = (c: Case): number => c.alibi[c.solution.who]![c.solution.slot]!;

/** How the lie comes apart, as one or two sentences. */
function refutation(c: Case, lang: Lang2): string {
  const lie = lieId(c);
  const tr = lang === 'tr';
  const claim = PLACE_IN_TEXT[c.claim]![lang];
  const at = TIMES[c.times[c.solution.slot]!];
  const witness = c.facts.findIndex((f, id) => id !== lie && f.kind === 'empty' && contradicts(c, lie, id));
  if (witness >= 0) {
    const q = personName(c, (c.facts[witness] as Extract<Fact, { kind: 'empty' }>).by, lang);
    return tr ? `Oysa ${q} tam o saatte ${nounWith(claim, 'gen')} bomboş olduğunu söylemişti.` : `Yet ${q} had said that ${claim} was empty just then.`;
  }
  const inside = c.alibi.findIndex((ids, p) => {
    const f = c.facts[ids[c.solution.slot]!]!;
    return p !== c.solution.who && f.kind === 'alibi' && f.place === c.claim;
  });
  if (inside >= 0) {
    const q = personName(c, inside, lang);
    return tr ? `Oysa ${q} ${at} sularında gerçekten ${wasIn(claim, 'they')} ve yanındakiler arasında böyle birini saymadı.` : `Yet ${q} really was in ${claim} at ${at}, and did not name any such person as being there.`;
  }
  return tr ? `Oysa bütün öbür ifadeler yan yana gelince, o saatte ${nounWith(claim, 'loc')} olamayacağı anlaşıldı.` : `Yet once every other account is laid side by side, there is no way to have been in ${claim} then.`;
}

/** The telegram that closes a case. */
export function telegram(c: Case, lang: Lang2, solved: boolean, accused: number): string {
  const s = c.solution;
  const tr = lang === 'tr';
  const who = personName(c, s.who, lang);
  const name = c.cast[s.who]!.name;
  const at = TIMES[c.times[s.slot]!];
  const place = PLACE_IN_TEXT[s.place]![lang];
  const claim = PLACE_IN_TEXT[c.claim]![lang];
  const trace = c.search[s.place]!.map((id) => c.facts[id]!).find((f) => f.kind === 'trace');
  let mark = '';
  if (trace && trace.kind === 'trace') {
    const what = (trace.cat === 0 ? SCENTS : POCKETS)[trace.value]![lang];
    mark = tr
      ? (trace.cat === 0 ? ` Kutudaki ${what} kokusu da aynı kişiyi işaret ediyordu.` : ` Olay yerindeki ${what} izi de aynı kişiyi işaret ediyordu.`)
      : (trace.cat === 0 ? ` The ${what} on the box pointed the same way.` : ` The ${what} left at the scene pointed the same way.`);
  }
  const head = tr
    ? solved
      ? `Tebrikler. ${ITEMS[c.item]!.tr} ${nameWith(name, 'gen')} bavulundan çıktı.`
      : accused === s.who
        ? `${nameWith(name, 'acc')} doğru bildin, ama saat ya da yer tutmadı; kanıt yetmeyince sisin içinde kayboldu.`
        : `Yazık. ${personName(c, accused, lang)} masum çıktı; ${who} ise sisin içinde kayboldu.`
    : solved
      ? `Congratulations. ${ITEMS[c.item]!.en} turned up in the luggage of ${who}.`
      : accused === s.who
        ? `You named ${who} rightly, but the time or the place would not hold, and without proof the thief slipped into the fog.`
        : `A pity. ${personName(c, accused, lang)} was innocent, and ${who} vanished into the fog.`;
  const story = tr
    ? ` ${at} sularında ${nounWith(place, 'loc')} emanetle baş başa kalan ${who} idi; kendisi ise ${claim === place ? 'başka bir yerde' : nounWith(claim, 'loc')} olduğunu söylemişti.`
    : ` At ${at} it was ${who} who was alone with the strongbox in ${place}, while claiming to have been in ${claim}.`;
  return `${head}${story} ${refutation(c, lang)}${mark}`;
}
