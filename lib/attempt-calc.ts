// Attempt calculator: which officer entries a candidate can still apply for, and how many
// exam cycles (chances) he or she has left. Age windows follow the "as on" dates and age
// bands printed in recent notifications; later cycles repeat the same pattern. Official
// notifications always win, so the page tells people to re-check them.

export type Stage =
  | 'c10' | 'c11' | 'c12' | 'p12'
  | 'd1' | 'd2' | 'd3'
  | 'e1' | 'e2' | 'e3' | 'e4'
  | 'grad';
export type DegreeKind = 'eng' | 'bscpm' | 'other';

export interface Profile {
  dob: string; // yyyy-mm-dd
  female: boolean;
  married: boolean;
  stage: Stage;
  degree: DegreeKind; // used for 3-year degree and graduates; engineering stages force 'eng'
  pcm12: boolean; // Physics, Chemistry, Maths in 12th
  ncc: boolean; // NCC 'C' certificate
  jee: boolean; // appears in / has JEE Main
}

export const STAGES: { v: Stage; label: string }[] = [
  { v: 'c10', label: 'Class 10 (now)' },
  { v: 'c11', label: 'Class 11 (now)' },
  { v: 'c12', label: 'Class 12 (now, appearing)' },
  { v: 'p12', label: '12th passed, not in college yet' },
  { v: 'd1', label: 'BSc / BA / BCom, 1st year' },
  { v: 'd2', label: 'BSc / BA / BCom, 2nd year' },
  { v: 'd3', label: 'BSc / BA / BCom, 3rd (final) year' },
  { v: 'e1', label: 'BTech / BE, 1st year' },
  { v: 'e2', label: 'BTech / BE, 2nd year' },
  { v: 'e3', label: 'BTech / BE, 3rd year' },
  { v: 'e4', label: 'BTech / BE, 4th (final) year' },
  { v: 'grad', label: 'Graduate (degree complete)' },
];

type Cycle = {
  label: string;
  ref: Date; // "as on" date
  closes: Date; // approximate last date to apply
  year: number; // year used for qualification checks
  confirmed: boolean;
};

type Qual = { pass12: number; degYear: number | null; deg: DegreeKind | null };

export interface Entry {
  id: string;
  group: 'NDA' | 'CDS' | 'AFCAT' | 'Army' | 'Navy';
  name: string;
  blurb: string;
  needs: string; // human readable criteria
  men?: boolean;
  minM: number; // min age in months at ref
  maxM: number;
  unmarried?: boolean;
  basis: string;
  cycles: () => Cycle[];
  qual: (q: Qual, p: Profile, c: Cycle) => string | null; // reason when not met
}

const d = (y: number, m: number, day: number) => new Date(Date.UTC(y, m - 1, day));
const addMonths = (dt: Date, n: number) => {
  const r = new Date(dt.getTime());
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
};
const addDays = (dt: Date, n: number) => new Date(dt.getTime() + n * 86400000);

export function dobWindow(e: { minM: number; maxM: number }, ref: Date) {
  return { from: addDays(addMonths(ref, -e.maxM), 1), to: addMonths(ref, -e.minM) };
}

const LAST = 2040;
const years = (from: number) => Array.from({ length: LAST - from + 1 }, (_, i) => from + i);

function toQual(p: Profile): Qual {
  let pass12 = 2026;
  if (p.stage === 'c10') pass12 = 2029;
  else if (p.stage === 'c11') pass12 = 2028;
  else if (p.stage === 'c12') pass12 = 2027;
  const degMap: Partial<Record<Stage, number>> = { d1: 2029, d2: 2028, d3: 2027, e1: 2030, e2: 2029, e3: 2028, e4: 2027, grad: 2026 };
  const degYear = degMap[p.stage] ?? null;
  const eng = p.stage.startsWith('e');
  const deg: DegreeKind | null = degYear == null ? null : eng ? 'eng' : p.degree;
  return { pass12, degYear, deg };
}

const hasDeg = (q: Qual, y: number) => q.degYear != null && q.degYear <= y;
const need12 = (q: Qual, y: number) => (q.pass12 <= y ? null : 'You will not be in Class 12 by then');
const noDeg = 'A degree is needed (final-year students may apply)';

const nda = (id: string, name: string, pcm: boolean): Entry => ({
  id, group: 'NDA', name,
  blurb: pcm ? 'Air Force, Navy and Naval Academy wings of the NDA exam' : 'Army wing of the NDA exam',
  needs: pcm ? '12th with Physics & Maths (appearing is fine) · unmarried' : '12th pass or appearing, any stream · unmarried',
  minM: 198, maxM: 234, unmarried: true,
  basis: 'Age band from the NDA I 2027 notice (born 2 Jul 2008 to 1 Jul 2011); NDA I and II repeat it every year.',
  cycles: () =>
    years(2027).flatMap((y) => [
      { label: `NDA I ${y}`, ref: d(y + 1, 1, 1), closes: d(y - 1, 12, 22), year: y, confirmed: y === 2027 },
      { label: `NDA II ${y}`, ref: d(y + 1, 7, 1), closes: d(y, 6, 10), year: y, confirmed: false },
    ]),
  qual: (q, p, c) => need12(q, c.label.startsWith('NDA II') ? c.year + 1 : c.year) || (pcm && !p.pcm12 ? 'Needs Physics & Maths in 12th' : null),
});

const cds = (id: string, name: string, blurb: string, minM: number, maxM: number, o: Partial<Entry>): Entry => ({
  id, group: 'CDS', name, blurb, needs: '', minM, maxM,
  basis: 'Age band from the CDS I 2027 notice; CDS I and II repeat it (II is six months later).',
  cycles: () =>
    years(2027).flatMap((y) => [
      { label: `CDS I ${y}`, ref: d(y + 1, 1, 1), closes: d(y - 1, 11, 10), year: y, confirmed: y === 2027 },
      { label: `CDS II ${y}`, ref: d(y + 1, 7, 1), closes: d(y, 6, 10), year: y, confirmed: false },
    ]),
  qual: (q, _p, c) => (hasDeg(q, c.year) ? null : noDeg),
  ...o,
});

const afcat = (id: string, name: string, blurb: string, needs: string, minM: number, maxM: number, qual: Entry['qual']): Entry => ({
  id, group: 'AFCAT', name, blurb, needs, minM, maxM,
  basis: 'Age bands from AFCAT 02/2026 and the AFCAT 01/2027 notice; AFCAT runs twice a year.',
  cycles: () =>
    years(2027).flatMap((y) => [
      { label: `AFCAT 01/${y}`, ref: d(y, 7, 1), closes: d(y - 1, 12, 11), year: y, confirmed: y === 2027 },
      { label: `AFCAT 02/${y}`, ref: d(y + 1, 1, 1), closes: d(y, 6, 30), year: y, confirmed: false },
    ]),
  qual,
});

const twice = (prefix: string, m1: number, m2: number, close1: [number, number], close2: [number, number], first: number, confirmedLabel: string) => () =>
  years(first).flatMap((y) => [
    { label: `${prefix} ${m1 === 1 ? 'Jan' : 'Apr'} ${y}`, ref: d(y, m1, 1), closes: d(y + (close1[0] < 0 ? -1 : 0), Math.abs(close1[0]), close1[1]), year: y, confirmed: `${prefix} ${m1 === 1 ? 'Jan' : 'Apr'} ${y}` === confirmedLabel },
    { label: `${prefix} ${m2 === 7 ? 'Jul' : 'Oct'} ${y}`, ref: d(y, m2, 1), closes: d(y + (close2[0] < 0 ? -1 : 0), Math.abs(close2[0]), close2[1]), year: y, confirmed: false },
  ]);

export const ENTRIES: Entry[] = [
  nda('nda-army', 'NDA, Army wing', false),
  nda('nda-airnavy', 'NDA, Air Force & Navy wings', true),
  cds('cds-ima', 'CDS, Indian Military Academy', 'Army officer, Dehradun', 228, 288, {
    men: true, unmarried: true, needs: 'Any degree (final year may apply) · men · unmarried',
  }),
  cds('cds-ina', 'CDS, Indian Naval Academy', 'Navy officer, Ezhimala', 228, 288, {
    men: true, unmarried: true, needs: 'BE/BTech, or BSc with Physics and Maths in 12th · men · unmarried',
    qual: (q, p, c) =>
      !hasDeg(q, c.year) ? noDeg
      : q.deg === 'eng' || (q.deg === 'bscpm' && p.pcm12) ? null
      : 'Needs an engineering degree, or BSc with Physics and Maths in 12th',
  }),
  cds('cds-afa', 'CDS, Air Force Academy', 'Flying branch, Hyderabad', 240, 288, {
    needs: 'Degree with Physics & Maths in 12th, or BE/BTech · men and women · unmarried (or 25+)',
    qual: (q, p, c) =>
      !hasDeg(q, c.year) ? noDeg
      : q.deg === 'eng' || p.pcm12 ? (p.married && ageMonths(p.dob, c.ref) < 300 ? 'Married candidates must be 25 or older' : null)
      : 'Needs Physics & Maths in 12th, or an engineering degree',
  }),
  cds('cds-ota', 'CDS, Officers Training Academy (men)', 'Army SSC officer, Chennai', 228, 300, {
    men: true, unmarried: true, needs: 'Any degree (final year may apply) · men · unmarried',
  }),
  cds('cds-ota-w', 'CDS, Officers Training Academy (women)', 'Army SSC officer, Chennai', 228, 300, {
    needs: 'Any degree (final year may apply) · women · unmarried',
    qual: (q, p, c) => (p.female ? (hasDeg(q, c.year) ? null : noDeg) : 'This entry is for women'),
  }),
  afcat('afcat-flying', 'AFCAT, Flying branch', 'Pilot, Air Force', 'Degree (60%) with Physics & Maths in 12th (50%), or BE/BTech · men and women', 240, 288,
    (q, p, c) => (!hasDeg(q, c.year) ? noDeg : q.deg === 'eng' || p.pcm12 ? null : 'Needs Physics & Maths in 12th, or an engineering degree')),
  afcat('afcat-gdt', 'AFCAT, Ground Duty (Technical)', 'AE(L) and AE(M), Air Force', 'BE/BTech (60%) · men and women', 240, 312,
    (q, p, c) => (!hasDeg(q, c.year) ? noDeg : q.deg === 'eng' && p.pcm12 ? null : 'Needs a BE/BTech and Physics & Maths in 12th')),
  afcat('afcat-gdn', 'AFCAT, Ground Duty (Non-Technical)', 'Admin, Logistics, Accounts, Education', 'Any degree (60%) · men and women', 240, 312,
    (q, _p, c) => (hasDeg(q, c.year) ? null : noDeg)),
  {
    id: 'army-tes', group: 'Army', name: 'Army, Technical Entry Scheme (10+2 TES)',
    blurb: '4-year engineering course, then Lieutenant', needs: '12th PCM · JEE Main · men · unmarried',
    men: true, unmarried: true, minM: 198, maxM: 234,
    basis: 'Age band from TES-54 (born 2 Jul 2006 to 1 Jul 2009); two intakes a year are assumed.',
    cycles: () => years(2027).flatMap((y) => [
      { label: `TES, Jan ${y} course`, ref: d(y, 1, 1), closes: d(y - 1, 6, 15), year: y, confirmed: false },
      { label: `TES, Jul ${y} course`, ref: d(y, 7, 1), closes: d(y - 1, 12, 15), year: y, confirmed: false },
    ]),
    qual: (q, p, c) => need12(q, c.year) || (!p.pcm12 ? 'Needs Physics, Chemistry & Maths in 12th' : !p.jee ? 'Needs a JEE Main score' : null),
  },
  {
    id: 'army-tgc', group: 'Army', name: 'Army, Technical Graduate Course (TGC)',
    blurb: 'Engineers into the Army, IMA Dehradun', needs: 'BE/BTech (final year may apply) · men · unmarried',
    men: true, unmarried: true, minM: 240, maxM: 324,
    basis: 'Age band from TGC-144 (born 2 Jan 2000 to 1 Jan 2007, as on 1 Jan 2027).',
    cycles: () => years(2027).flatMap((y) => [
      { label: `TGC, Jan ${y} ref`, ref: d(y, 1, 1), closes: d(y, 1, 31), year: y, confirmed: y === 2027 },
      { label: `TGC, Jul ${y} ref`, ref: d(y, 7, 1), closes: d(y, 6, 30), year: y, confirmed: false },
    ]),
    qual: (q, _p, c) => (!hasDeg(q, c.year) ? noDeg : q.deg === 'eng' ? null : 'Needs an engineering degree'),
  },
  {
    id: 'army-ssct', group: 'Army', name: 'Army, SSC Technical',
    blurb: 'Short Service Commission for engineers', needs: 'BE/BTech (final year may apply) · men and women · unmarried',
    unmarried: true, minM: 240, maxM: 324,
    basis: 'Age band from SSC Tech-68 (20 to 27 years as on 1 Apr 2027).',
    cycles: twice('SSC Tech', 4, 10, [-10, 31], [4, 30], 2027, 'SSC Tech Apr 2027'),
    qual: (q, _p, c) => (!hasDeg(q, c.year) ? noDeg : q.deg === 'eng' ? null : 'Needs an engineering degree'),
  },
  {
    id: 'army-ncc', group: 'Army', name: 'Army, NCC Special Entry',
    blurb: 'For NCC C-certificate holders', needs: 'Degree (50%) · NCC C with B grade · men and women · unmarried',
    unmarried: true, minM: 228, maxM: 300,
    basis: 'Age band from the 125th NCC Special Entry notice (19 to 25 years as on 1 Apr 2027).',
    cycles: twice('NCC Special', 4, 10, [-10, 31], [4, 30], 2027, 'NCC Special Apr 2027'),
    qual: (q, p, c) => (!hasDeg(q, c.year) ? noDeg : p.ncc ? null : 'Needs an NCC C certificate (B grade)'),
  },
  {
    id: 'navy-btech', group: 'Navy', name: 'Navy, 10+2 BTech Cadet Entry',
    blurb: 'Engineering degree at Naval Academy, then Sub Lieutenant', needs: '12th PCM (70%) · JEE Main · men and women · unmarried',
    unmarried: true, minM: 204, maxM: 234,
    basis: 'Age band from the January 2027 course notice (born 2 Jul 2007 to 1 Jan 2010).',
    cycles: () => years(2027).flatMap((y) => [
      { label: `Navy 10+2 BTech, Jan ${y}`, ref: d(y, 1, 1), closes: d(y - 1, 7, 1), year: y, confirmed: y === 2027 },
      { label: `Navy 10+2 BTech, Jul ${y}`, ref: d(y, 7, 1), closes: d(y - 1, 12, 1), year: y, confirmed: false },
    ]),
    qual: (q, p, c) => need12(q, c.year) || (!p.pcm12 ? 'Needs Physics, Chemistry & Maths in 12th' : !p.jee ? 'Needs a JEE Main score' : null),
  },
];

function ageMonths(dob: string, ref: Date) {
  const b = new Date(dob + 'T00:00:00Z');
  return (ref.getUTCFullYear() - b.getUTCFullYear()) * 12 + (ref.getUTCMonth() - b.getUTCMonth()) - (ref.getUTCDate() < b.getUTCDate() ? 1 : 0);
}

export interface CycleResult {
  label: string;
  closes: Date;
  from: Date;
  to: Date;
  ok: boolean;
  reason: string | null;
  confirmed: boolean;
}
export interface EntryResult {
  entry: Entry;
  cycles: CycleResult[];
  chances: number;
  next: CycleResult | null;
  status: 'now' | 'later' | 'no';
  why: string;
}

export function evaluate(p: Profile, today = new Date()): EntryResult[] {
  const dob = new Date(p.dob + 'T00:00:00Z');
  const q = toQual(p);
  const t0 = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const yearAhead = addMonths(t0, 12);
  return ENTRIES.map((entry) => {
    const cycles: CycleResult[] = entry.cycles()
      .filter((c) => c.closes >= t0)
      .sort((a, b) => a.closes.getTime() - b.closes.getTime())
      .map((c) => {
        const w = dobWindow(entry, c.ref);
        let reason: string | null = null;
        if (entry.men && p.female) reason = 'This entry is for men only';
        else if (entry.unmarried && p.married && entry.id !== 'cds-afa') reason = 'Only unmarried candidates can apply';
        else if (dob < w.from) reason = 'Over the age limit';
        else if (dob > w.to) reason = 'Below the minimum age';
        else reason = entry.qual(q, p, c);
        return { label: c.label, closes: c.closes, from: w.from, to: w.to, ok: !reason, reason, confirmed: c.confirmed };
      });
    const okC = cycles.filter((c) => c.ok);
    const next = okC[0] ?? null;
    let status: EntryResult['status'] = 'no';
    if (next) status = next.closes <= yearAhead ? 'now' : 'later';
    let why = '';
    if (!next) {
      const fixed = [...cycles].reverse().find((c) => c.reason && !/age limit|Below/.test(c.reason));
      const aged = cycles.every((c) => c.reason === 'Over the age limit');
      why = entry.men && p.female ? 'This entry is for men only.'
        : entry.unmarried && p.married && entry.id !== 'cds-afa' ? 'Only unmarried candidates can apply.'
        : aged ? 'You have crossed the upper age limit.'
        : fixed?.reason ?? cycles[0]?.reason ?? 'Not eligible.';
    }
    return { entry, cycles, chances: okC.length, next, status, why };
  });
}
