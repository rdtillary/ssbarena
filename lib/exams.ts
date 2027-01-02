import { PaperKind, examOf, paperOfTest, papersOf } from '@/lib/chapters';

// Exam capsules (sold as one-time packs). Add a new object here to launch another capsule.
// The id must start with "nda", "cds" or "afcat": that picks the chapter list (see lib/chapters.ts).
// The array order is the order on the site: the two capsules with a ribbon stay first.
// `ribbon` (optional) is the red corner ribbon on the card.
// NDA and CDS dates are from the UPSC calendar 2027; AFCAT dates are from the IAF notice.
//
// CDS is sold as two capsules per attempt: IMA (also INA and AFA: English, GK, Maths) and OTA (no Maths).
// An OTA capsule has no tests of its own: `testsFrom` names the IMA capsule whose tests it shows and
// `papers` the ones it takes. Buying an IMA capsule also opens the OTA one (see capsulesOpenedBy).
export const EXAM_SERIES = [
  {
    id: 'cds-1-2027',
    ribbon: 'Most loved',
    title: 'UPSC CDS 1 2027 IMA Capsule',
    short: 'CDS 1 2027 IMA',
    note: 'English, GK and Maths. For IMA, INA and AFA. The OTA capsule is included.',
    examDate: '2027-04-11',
    endsAt: '2027-04-11T23:59:59+05:30',
    priceInr: 199,
    ssbValueInr: 399,
    ssbMonths: 4,
    language: 'English',
    image: '/exams/cds-1-academy.png',
  },
  {
    id: 'nda-2-2027',
    ribbon: 'Best value',
    title: 'UPSC NDA 2 2027 Capsule',
    short: 'NDA 2 2027',
    examDate: '2027-09-19',
    endsAt: '2027-09-19T23:59:59+05:30',
    priceInr: 399,
    ssbValueInr: 899,
    ssbMonths: 9,
    language: 'English',
    image: '/exams/nda-2-academy.png',
    // The ₹19 NDA 2 2027 Class 11 plan (lib/nda2-guide.ts) comes free with this capsule.
    bonusGuide: true,
  },
  {
    id: 'cds-1-2027-ota',
    testsFrom: 'cds-1-2027',
    papers: ['eng', 'gk'] as PaperKind[],
    title: 'UPSC CDS 1 2027 OTA Capsule',
    short: 'CDS 1 2027 OTA',
    note: 'English and GK only. OTA has no Maths paper.',
    examDate: '2027-04-11',
    endsAt: '2027-04-11T23:59:59+05:30',
    priceInr: 199,
    ssbValueInr: 399,
    ssbMonths: 4,
    language: 'English',
    image: '/exams/cds-ota-academy.jpg',
  },
  {
    id: 'nda-1-2027',
    title: 'UPSC NDA 1 2027 Capsule',
    short: 'NDA 1 2027',
    examDate: '2027-04-11',
    // Capsule access and the free SSB Pack both end when the exam day ends (IST).
    endsAt: '2027-04-11T23:59:59+05:30',
    priceInr: 199,
    // Struck-through value of the SSB Pack that is included free.
    ssbValueInr: 399,
    ssbMonths: 4,
    language: 'English',
    image: '/exams/nda-academy.jpg',
    // The ₹19 NDA 2 2027 Class 11 plan (lib/nda2-guide.ts) comes free with this capsule.
    bonusGuide: true,
  },
  {
    id: 'cds-2-2027',
    title: 'UPSC CDS 2 2027 IMA Capsule',
    short: 'CDS 2 2027 IMA',
    note: 'English, GK and Maths. For IMA, INA and AFA. The OTA capsule is included.',
    examDate: '2027-09-19',
    endsAt: '2027-09-19T23:59:59+05:30',
    priceInr: 399,
    ssbValueInr: 899,
    ssbMonths: 9,
    language: 'English',
    image: '/exams/cds-2-academy.png',
  },
  {
    id: 'cds-2-2027-ota',
    testsFrom: 'cds-2-2027',
    papers: ['eng', 'gk'] as PaperKind[],
    title: 'UPSC CDS 2 2027 OTA Capsule',
    short: 'CDS 2 2027 OTA',
    note: 'English and GK only. OTA has no Maths paper.',
    examDate: '2027-09-19',
    endsAt: '2027-09-19T23:59:59+05:30',
    priceInr: 399,
    ssbValueInr: 899,
    ssbMonths: 9,
    language: 'English',
    image: '/exams/cds-ota-academy.jpg',
  },
  {
    id: 'afcat-1-2027',
    title: 'IAF AFCAT 1 2027 Capsule',
    short: 'AFCAT 1 2027',
    // AFCAT 01/2027 online exam: 31 Jan 2027 (IAF notice, Nov 2026).
    examDate: '2027-01-31',
    endsAt: '2027-01-31T23:59:59+05:30',
    priceInr: 199,
    ssbValueInr: 199,
    ssbMonths: 2,
    language: 'English',
    image: '/exams/afcat-1-jet.jpg',
  },
  {
    id: 'afcat-2-2027',
    title: 'IAF AFCAT 2 2027 Capsule',
    short: 'AFCAT 2 2027',
    // Not notified yet (AFCAT 2 is held in August). Update when the IAF announces it.
    examDate: '2027-08-29',
    endsAt: '2027-08-29T23:59:59+05:30',
    priceInr: 399,
    ssbValueInr: 799,
    ssbMonths: 8,
    language: 'English',
    image: '/exams/afcat-2-jet.jpg',
  },
];

export const FALLBACK_EXAM_IMAGE = '/exams/nda-academy.jpg';

export type ExamSeries = (typeof EXAM_SERIES)[number];
export const getSeries = (id: string) => EXAM_SERIES.find((s) => s.id === id);
/** The capsule whose mock_tests rows this one shows: itself, except for the OTA capsules. */
export const testsSource = (id: string) => getSeries(id)?.testsFrom || id;
/** The exam papers in a capsule, e.g. English and GK for OTA. */
export const capsulePapers = (id: string): PaperKind[] => getSeries(id)?.papers || papersOf(examOf(id));
/** Whether a test (a mock_tests row) is part of a capsule. */
export function capsuleHasTest(id: string, t: { series_id: string; title: string; paper: string }) {
  if (t.series_id !== testsSource(id)) return false;
  const papers = getSeries(id)?.papers;
  const kind = papers && paperOfTest(examOf(id), t);
  return !papers || Boolean(kind && papers.includes(kind));
}
/** Every capsule one purchase opens: the one bought, and any capsule made only of its tests. */
export const capsulesOpenedBy = (id: string) => [id, ...EXAM_SERIES.filter((s) => s.testsFrom === id).map((s) => s.id)];
export const seriesOpen = (s: ExamSeries) => Date.now() < new Date(s.endsAt).getTime();

export interface MockTestInfo {
  id: number;
  title: string;
  paper: string;
  duration_minutes: number;
  question_count: number;
  is_free: boolean;
  attempt: { id: number; submitted: boolean; score: number | null } | null;
}

// PYQ: "PYQ", "previous year", "past paper", or a year in the name. Everything else is a mini mock.
export const isPyqTest = (t: { title: string; paper: string }) =>
  /pyq|previous[\s-]*year|past[\s-]*paper|\b(19|20)\d{2}\b/i.test(`${t.title} ${t.paper}`) && !/mini/i.test(t.title);

export type SeriesInfo = ExamSeries & { owned: boolean; prep?: number; unpaid?: boolean; tests: MockTestInfo[] };
