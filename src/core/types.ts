/** Carriages in train order, engine side last. Walking costs time per carriage passed. */
export const BAGGAGE = 0, GREEN = 1, BLUE = 2, SALON = 3, DINING = 4;
export const CARRIAGES = 5;
/** The four moments of the evening a passenger can be asked about. */
export const TIMES = ['21.00', '21.30', '22.00', '22.30'] as const;

export const MINUTES = 360;
export const ASK_COST = 15;
export const SEARCH_COST = 20;
export const WALK_COST = 5;
export const WRONG_COST = 15;

export interface Look {
  female: boolean;
  skin: number;
  face: number;
  hair: number;
  hairStyle: number;
  hat: number; // 0 = bare head
  eyes: number; // 0 none, 1 monocle, 2 round glasses, 3 pince-nez
  mouth: number; // moustache for men, lips for women
  /** Variant within the garb. */
  dress: number;
  cloth: number;
  accent: number;
  /** Clothes, hat and what is in the hand all follow the job. */
  job: number;
  /** 0 young, 1 middle-aged, 2 old. */
  age: number;
  nose: number;
  eyeShape: number;
  /** Head turned to the left, straight or to the right: -1, 0, 1. */
  turn: number;
  /** Narrow, square or sloping shoulders. */
  shoulders: number;
  beard: number; // men: 0 none
  veil: boolean; // women with hats
}

export interface Person {
  name: number;
  job: number;
  voice: number;
  scent: number;
  smoke: number;
  look: Look;
}

export type Fact =
  /** "At `slot` I was in `place`, with the passengers in bit mask `mates`." */
  | { kind: 'alibi'; by: number; slot: number; place: number; mates: number }
  | { kind: 'empty'; by: number; slot: number; place: number }
  | { kind: 'saw'; by: number; slot: number; place: number; who: number }
  | { kind: 'hat'; by: number; slot: number; place: number }
  /** The stolen thing was still there during `slot`, so the theft came later. */
  | { kind: 'there'; by: number; slot: number }
  /** It was already gone by the end of `slot`. */
  | { kind: 'gone'; by: number; slot: number }
  | { kind: 'scene'; by: number; place: number }
  | { kind: 'trace'; by: number; cat: 0 | 1; value: number };

export interface Hypothesis { who: number; slot: number; place: number }

export interface Case {
  seed: number;
  /** 0 is the tutorial. */
  level: number;
  item: number;
  /** Carriage ids that exist in this case. */
  places: number[];
  /** Indices into TIMES. */
  times: number[];
  cast: Person[];
  /** truth[slot][person] = carriage. */
  truth: number[][];
  solution: Hypothesis;
  /** Where the culprit claims to have been. */
  claim: number;
  facts: Fact[];
  /** Fact id answering "where were you at slot s", by [person][slot]. */
  alibi: number[][];
  /** Fact id answering "did you notice anything", by person. */
  notice: number[];
  /** Fact ids found by searching each carriage (index = carriage id). */
  search: number[][];
  /** Extra fact each passenger lets slip when a contradiction flusters them, or -1. */
  bonus: number[];
  /** Where each passenger sits now. */
  seat: number[];
  /** Where the detective starts. */
  start: number;
  /** A smallest-found set of fact ids that settles the case. */
  proof: number[];
}
