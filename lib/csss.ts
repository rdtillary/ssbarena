// CSSS Cognitive Battery practice: 5 abilities. Questions are built from a seed,
// so every mock/drill is the same each time it is opened.

export type Domain = 'space' | 'visual' | 'memory' | 'attention' | 'language';

export const DOMAINS: { id: Domain; label: string; seconds: number; tip: string }[] = [
  { id: 'space', label: 'Space & Form Perception', seconds: 25, tip: 'Pick one distinctive arm of the shape and track where it goes as you turn it. A flipped shape can never be rotated back.' },
  { id: 'visual', label: 'Visualization', seconds: 30, tip: 'Unfold one fold at a time, in reverse order. Each unfold mirrors the holes across the crease.' },
  { id: 'memory', label: 'Working Memory', seconds: 20, tip: 'Group digits in chunks of 2 or 3 and rehearse them silently before the screen changes.' },
  { id: 'attention', label: 'Attention & Focus', seconds: 20, tip: 'Scan row by row in one direction. Do not let your eyes jump around.' },
  { id: 'language', label: 'Language Ability', seconds: 20, tip: 'Read the whole sentence first, rule out clearly wrong options, and read one page of English daily.' },
];

export type Figure =
  | { kind: 'cells'; size: number; cells: number[] }
  | { kind: 'paper'; folds?: ('V' | 'H')[]; holes: number[] };

export interface Question {
  domain: Domain;
  prompt: string;
  memorise?: { text: string; seconds: number };
  figure?: Figure;
  grid?: string[]; // rows of characters to scan
  options: (string | Figure)[];
  answer: number;
}

type Rand = () => number;
const rng = (seed: number): Rand => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (r: Rand, n: number) => Math.floor(r() * n);
const shuffle = <T,>(r: Rand, a: T[]) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = int(r, i + 1);
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};
function withOptions<T>(r: Rand, correct: T, wrong: T[]) {
  const options = shuffle(r, [correct, ...wrong]);
  return { options, answer: options.indexOf(correct) };
}

// ---------- Space & Form ----------
const N = 4;
const rotate = (c: number[]) => c.map((i) => (i % N) * N + (N - 1 - Math.floor(i / N))).sort((a, b) => a - b);
const mirror = (c: number[]) => c.map((i) => Math.floor(i / N) * N + (N - 1 - (i % N))).sort((a, b) => a - b);
// Position-independent key, so a shifted copy counts as the same shape.
const shapeKey = (c: number[]) => {
  const minR = Math.min(...c.map((i) => Math.floor(i / N)));
  const minC = Math.min(...c.map((i) => i % N));
  return c.map((i) => (Math.floor(i / N) - minR) * N + ((i % N) - minC)).sort((a, b) => a - b).join(',');
};
const turns = (c: number[]) => {
  const a = rotate(c);
  const b = rotate(a);
  return [c, a, b, rotate(b)];
};
const neighbours = (i: number) =>
  [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter((x) => x >= 0 && x < N * N);

function blob(r: Rand, n: number): number[] {
  const cells = [int(r, N * N)];
  while (cells.length < n) {
    const next = neighbours(cells[int(r, cells.length)]).filter((x) => !cells.includes(x));
    if (next.length) cells.push(next[int(r, next.length)]);
  }
  return cells.sort((a, b) => a - b);
}

function spaceQ(r: Rand): Question {
  for (;;) {
    const base = blob(r, 6);
    const own = turns(base).map(shapeKey);
    const flipped = turns(mirror(base));
    // Needs a shape with no symmetry, so only one option can be right.
    if (new Set([...own, ...flipped.map(shapeKey)]).size !== 8) continue;
    const correct = turns(base)[1 + int(r, 3)];
    const wrong = shuffle(r, flipped).slice(0, 3);
    const fig = (cells: number[]): Figure => ({ kind: 'cells', size: N, cells });
    return {
      domain: 'space',
      prompt: 'Which option is the SAME shape, only rotated (not flipped)?',
      figure: fig(base),
      ...withOptions<Figure>(r, fig(correct), wrong.map(fig)),
    };
  }
}

// ---------- Visualization: fold a 4x4 sheet, punch, unfold ----------
function visualQ(r: Rand): Question {
  const folds: ('V' | 'H')[] = r() < 0.5 ? [r() < 0.5 ? 'V' : 'H'] : shuffle<'V' | 'H'>(r, ['V', 'H']);
  const cols = folds.includes('V') ? 2 : 4; // V: right half folded onto left
  const rows = folds.includes('H') ? 2 : 4; // H: bottom half folded onto top
  const spots: number[] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) spots.push(y * 4 + x);
  const punched = shuffle(r, spots).slice(0, folds.length === 1 ? 2 : 1);
  const unfold = (holes: number[]) => {
    let all = holes;
    if (folds.includes('V')) all = all.concat(all.map((i) => Math.floor(i / 4) * 4 + (3 - (i % 4))));
    if (folds.includes('H')) all = all.concat(all.map((i) => (3 - Math.floor(i / 4)) * 4 + (i % 4)));
    return Array.from(new Set(all)).sort((a, b) => a - b);
  };
  const right = unfold(punched);
  const seen = new Set([right.join()]);
  const wrong: number[][] = [];
  const add = (h: number[]) => {
    const s = [...h].sort((a, b) => a - b);
    if (wrong.length < 3 && s.length && !seen.has(s.join())) {
      seen.add(s.join());
      wrong.push(s);
    }
  };
  add(right.map((i) => Math.floor(i / 4) * 4 + (((i % 4) + 2) % 4))); // slid instead of mirrored
  add(punched);
  while (wrong.length < 3) {
    const drop = right[int(r, right.length)];
    add([...right.filter((i) => i !== drop), shuffle(r, Array.from({ length: 16 }, (_, i) => i)).find((i) => !right.includes(i))!]);
  }
  const names = folds.map((f) => (f === 'V' ? 'right half onto the left' : 'bottom half onto the top'));
  const fig = (holes: number[]): Figure => ({ kind: 'paper', holes });
  return {
    domain: 'visual',
    prompt: `A square sheet is folded ${names.join(', then ')} and punched as shown. How does it look when opened?`,
    figure: { kind: 'paper', folds, holes: punched },
    ...withOptions<Figure>(r, fig(right), wrong.map(fig)),
  };
}

// ---------- Working memory ----------
function memoryQ(r: Rand): Question {
  const type = int(r, 4);
  const len = 5 + int(r, 2);
  const digits = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, len);
  const memorise = { text: digits.join('  '), seconds: len };
  const uniq = (correct: string, make: () => string) => {
    const set = new Set<string>();
    while (set.size < 3) {
      const v = make();
      if (v !== correct) set.add(v);
    }
    return withOptions<string>(r, correct, Array.from(set));
  };
  const swapped = (a: number[]) => () => {
    const x = [...a];
    const i = int(r, x.length);
    const j = (i + 1 + int(r, x.length - 1)) % x.length;
    [x[i], x[j]] = [x[j], x[i]];
    return x.join(' ');
  };
  if (type === 0) {
    const rev = [...digits].reverse();
    return { domain: 'memory', memorise, prompt: 'Which is the sequence in REVERSE order?', ...uniq(rev.join(' '), swapped(rev)) };
  }
  if (type === 1) {
    const asc = [...digits].sort((a, b) => a - b);
    return { domain: 'memory', memorise, prompt: 'Which shows the same digits from SMALLEST to LARGEST?', ...uniq(asc.join(' '), () => {
      const x = [...asc];
      x[int(r, len)] = int(r, 10);
      return x.sort((a, b) => a - b).join(' ');
    }) };
  }
  if (type === 2) {
    const p = int(r, len);
    const nth = ['1st', '2nd', '3rd', '4th', '5th', '6th'][p];
    return { domain: 'memory', memorise, prompt: `What was the ${nth} digit?`, ...uniq(String(digits[p]), () => String(digits[int(r, len)])) };
  }
  const sum = digits[0] + digits[len - 1];
  return { domain: 'memory', memorise, prompt: 'What is the SUM of the first and last digits?', ...uniq(String(sum), () => String(Math.max(0, sum + int(r, 9) - 4))) };
}

// ---------- Attention ----------
const PAIRS = [['E', 'F'], ['O', 'Q'], ['P', 'R'], ['M', 'N'], ['C', 'G'], ['V', 'Y'], ['8', '3'], ['6', '9'], ['b', 'd'], ['I', 'l']];
function attentionQ(r: Rand): Question {
  if (r() < 0.65) {
    const [target, other] = shuffle(r, PAIRS[int(r, PAIRS.length)]);
    const count = 4 + int(r, 7);
    const chars = shuffle(r, [...Array(count).fill(target), ...Array(36 - count).fill(other)]);
    const grid = Array.from({ length: 6 }, (_, i) => chars.slice(i * 6, i * 6 + 6).join(''));
    const wrong = shuffle(r, [-2, -1, 1, 2]).slice(0, 3).map((d) => String(count + d));
    return { domain: 'attention', prompt: `How many times does "${target}" appear?`, grid, ...withOptions<string>(r, String(count), wrong) };
  }
  const abc = 'ABCDEFGHJKLMNPRSTUVXYZ23456789';
  const code = Array.from({ length: 8 }, () => abc[int(r, abc.length)]).join('');
  const wrong = new Set<string>();
  while (wrong.size < 3) {
    const x = code.split('');
    const i = int(r, 7);
    if (r() < 0.5) [x[i], x[i + 1]] = [x[i + 1], x[i]];
    else x[i] = abc[int(r, abc.length)];
    if (x.join('') !== code) wrong.add(x.join(''));
  }
  return { domain: 'attention', prompt: 'Find the exact match of this code.', grid: [code], ...withOptions<string>(r, code, Array.from(wrong)) };
}

// ---------- Language ----------
// question | correct | wrong | wrong | wrong
const LANGUAGE = `Synonym of BRAVE|Valiant|Timid|Careless|Proud
Synonym of RAPID|Swift|Rigid|Steady|Late
Synonym of CANDID|Frank|Secretive|Sweet|Clever
Synonym of DILIGENT|Hardworking|Delayed|Gentle|Doubtful
Synonym of VIGILANT|Watchful|Violent|Sleepy|Proud
Synonym of ARDUOUS|Difficult|Eager|Simple|Hot
Synonym of PRUDENT|Wise|Rude|Hasty|Shy
Synonym of ADVERSARY|Opponent|Adviser|Ally|Admirer
Synonym of CONCEAL|Hide|Reveal|Combine|Agree
Synonym of TENACIOUS|Persistent|Tense|Weak|Generous
Synonym of AUGMENT|Increase|Argue|Reduce|Predict
Synonym of LUCID|Clear|Lucky|Dim|Loose
Synonym of IMPEDE|Obstruct|Assist|Imply|Hurry
Synonym of ZEAL|Enthusiasm|Jealousy|Fear|Calm
Synonym of FEASIBLE|Practicable|Doubtful|Festive|Costly
Synonym of METICULOUS|Careful|Careless|Metallic|Quick
Antonym of EXPAND|Contract|Extend|Explain|Enlarge
Antonym of VICTORY|Defeat|Triumph|Success|Conquest
Antonym of HOSTILE|Friendly|Angry|Hasty|Foreign
Antonym of ASCEND|Descend|Climb|Assert|Rise
Antonym of OPTIMIST|Pessimist|Realist|Optician|Idealist
Antonym of SCARCE|Abundant|Rare|Scared|Costly
Antonym of RIGID|Flexible|Strict|Firm|Rough
Antonym of HUMBLE|Arrogant|Modest|Gentle|Poor
Antonym of ACCEPT|Reject|Admit|Receive|Except
Antonym of TRANSPARENT|Opaque|Clear|Visible|Bright
Antonym of VOLUNTARY|Compulsory|Willing|Free|Valuable
Antonym of BARREN|Fertile|Empty|Dry|Bare
Antonym of PERMANENT|Temporary|Lasting|Fixed|Frequent
Antonym of CAUTIOUS|Reckless|Careful|Alert|Slow
Antonym of PRAISE|Criticise|Applaud|Pray|Admire
Antonym of DEFEND|Attack|Protect|Guard|Deny
He has been working here ___ 2021.|since|for|from|by
The platoon has been marching ___ three hours.|for|since|from|during
Neither of the two answers ___ correct.|is|are|were|have been
The captain, along with his men, ___ reached.|has|have|are|were
She is good ___ mathematics.|at|in|on|with
If I ___ you, I would apologise.|were|am|will be|have been
The train ___ before we reached the station.|had left|has left|leaves|was leave
One of my friends ___ in the Navy.|serves|serve|are serving|have served
He prefers tea ___ coffee.|to|than|over than|from
No sooner did he arrive ___ it began to rain.|than|when|then|that
He is senior ___ me by two years.|to|than|from|of
Each of the cadets ___ given a map.|was|were|are|have
We must abide ___ the rules.|by|with|to|on
The news ___ very encouraging.|is|are|were|have been
Hardly had I sat down ___ the phone rang.|when|than|then|that
She insisted ___ paying the bill.|on|for|to|at
One word: a person who can speak two languages|Bilingual|Linguist|Biennial|Polyglot only
One word: that which cannot be avoided|Inevitable|Invisible|Incurable|Incredible
One word: a government by the people|Democracy|Autocracy|Monarchy|Oligarchy
One word: one who fights for pay in a foreign army|Mercenary|Missionary|Veteran|Recruit
One word: that which cannot be heard|Inaudible|Illegible|Invisible|Inedible
One word: a place where weapons are stored|Armoury|Granary|Archive|Barracks
One word: handwriting that cannot be read|Illegible|Eligible|Inaudible|Illiterate
One word: occurring once a year|Annual|Biennial|Perennial|Centennial
Idiom: "to burn the midnight oil" means|To work late into the night|To waste fuel|To start a fire|To sleep early
Idiom: "at the eleventh hour" means|At the last moment|Late at night|Before time|Very often
Idiom: "to bite the bullet" means|To face something unpleasant bravely|To get injured|To shoot first|To refuse an order
Idiom: "a blessing in disguise" means|Something good that first seemed bad|A secret prayer|A false friend|A lucky costume
Idiom: "to turn a deaf ear" means|To refuse to listen|To lose hearing|To listen closely|To change sides
Idiom: "once in a blue moon" means|Very rarely|Every month|At night|Very happily
Idiom: "to keep one's head" means|To stay calm|To be proud|To save money|To remember
Idiom: "to stand one's ground" means|To refuse to give way|To own land|To wait in line|To stand at attention
Correctly spelt word|Accommodate|Accomodate|Acommodate|Accomadate
Correctly spelt word|Lieutenant|Leiutenant|Lieutinant|Lutenant
Correctly spelt word|Discipline|Disipline|Discipiline|Descipline
Correctly spelt word|Occurrence|Occurence|Ocurrence|Occurrance
Correctly spelt word|Perseverance|Perseverence|Perserverance|Persevarance
Correctly spelt word|Rendezvous|Rendevous|Randezvous|Rendezvouz
Correctly spelt word|Manoeuvre|Manoeuver|Manoevre|Maneouvre
Correctly spelt word|Surveillance|Surveilance|Survellance|Surveillence
Book is to Library as Painting is to|Gallery|Brush|Artist|Frame
Pilot is to Aircraft as Captain is to|Ship|Port|Sea|Crew
Doctor is to Hospital as Judge is to|Court|Law|Verdict|Lawyer
Thermometer is to Temperature as Barometer is to|Pressure|Humidity|Speed|Depth
Soldier is to Regiment as Sailor is to|Crew|Anchor|Harbour|Voyage
Hunger is to Food as Fatigue is to|Rest|Work|Sleeplessness|Exercise
Odd one out|Carrot|Mango|Banana|Guava
Odd one out|Whale|Shark|Rohu|Hilsa
Odd one out|Compass|Rifle|Pistol|Carbine
Odd one out|Kathak|Sitar|Veena|Sarod`.split('\n').map((l) => l.replace('Polyglot only', 'Monolingual').split('|'));

// ---------- Tests ----------
export interface CsssTest {
  id: string;
  title: string;
  blurb: string;
  is_free: boolean;
  sections: { domain: Domain; count: number }[];
}

export const MOCK_COUNT = 10;
export const DRILL_COUNT = 3; // per ability

export const CSSS_MOCKS: CsssTest[] = Array.from({ length: MOCK_COUNT }, (_, i) => ({
  id: `mock-${i + 1}`,
  title: `CSSS Full Mock ${String(i + 1).padStart(2, '0')}`,
  blurb: '5 abilities · 40 questions',
  is_free: i === 0,
  sections: DOMAINS.map((d) => ({ domain: d.id, count: 8 })),
}));

export const CSSS_DRILLS: CsssTest[] = DOMAINS.flatMap((d) =>
  Array.from({ length: DRILL_COUNT }, (_, i) => ({
    id: `${d.id}-${i + 1}`,
    title: `${d.label} · Drill ${i + 1}`,
    blurb: '15 questions',
    is_free: i === 0,
    sections: [{ domain: d.id, count: 15 }],
  }))
);

export const getCsssTest = (id: string) => [...CSSS_MOCKS, ...CSSS_DRILLS].find((t) => t.id === id);

const BUILD = { space: spaceQ, visual: visualQ, memory: memoryQ, attention: attentionQ };

export function buildQuestions(test: CsssTest): Question[] {
  const index = [...CSSS_MOCKS, ...CSSS_DRILLS].findIndex((t) => t.id === test.id);
  const r = rng(1000 + index * 97);
  return test.sections.flatMap(({ domain, count }) => {
    if (domain !== 'language') return Array.from({ length: count }, () => BUILD[domain](r));
    // Mocks walk through the bank without repeats; drills take their own slices.
    const bank = shuffle(rng(7), LANGUAGE);
    const start = test.id.startsWith('mock') ? index * count : (Number(test.id.split('-')[1]) - 1) * count;
    return Array.from({ length: count }, (_, i) => {
      const [prompt, correct, ...wrong] = bank[(start + i) % bank.length];
      return { domain, prompt, ...withOptions<string>(r, correct, wrong) } as Question;
    });
  });
}

// One easy sample per ability, shown before a test.
export function sampleQuestions(domains: Domain[]): Question[] {
  const r = rng(5);
  return domains.map((d) =>
    d === 'language'
      ? { domain: d, prompt: 'Synonym of BEGIN', ...withOptions<string>(r, 'Start', ['End', 'Stop', 'Wait']) }
      : BUILD[d](r)
  );
}

// ---------- Analysis ----------
export interface Response {
  domain: Domain;
  chosen: number | null; // null = ran out of time
  correct: boolean;
  seconds: number;
}

export function analyseCsss(responses: Response[]) {
  const domains = DOMAINS.map((d) => {
    const rs = responses.filter((x) => x.domain === d.id);
    const correct = rs.filter((x) => x.correct).length;
    const accuracy = rs.length ? Math.round((correct / rs.length) * 100) : 0;
    const avgSeconds = rs.length ? rs.reduce((a, x) => a + x.seconds, 0) / rs.length : 0;
    const timeouts = rs.filter((x) => x.chosen === null).length;
    const fast = avgSeconds <= d.seconds * 0.55;
    const verdict =
      accuracy >= 75
        ? fast ? 'Fast and accurate. Keep it up.' : 'Accurate. Now work on speed.'
        : fast ? 'Rushing. Slow down a little and check.' : 'Needs practice on both accuracy and speed.';
    return { ...d, total: rs.length, correct, accuracy, avgSeconds, timeouts, verdict };
  }).filter((d) => d.total);
  const correct = responses.filter((x) => x.correct).length;
  return {
    domains,
    correct,
    total: responses.length,
    accuracy: responses.length ? Math.round((correct / responses.length) * 100) : 0,
    timeouts: responses.filter((x) => x.chosen === null).length,
    avgSeconds: responses.length ? responses.reduce((a, x) => a + x.seconds, 0) / responses.length : 0,
  };
}
