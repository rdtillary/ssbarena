// Exam test series. Add a new object here to launch another exam.
export const EXAM_SERIES = [
  {
    id: 'nda-1-2027',
    title: 'UPSC NDA 1 2027 Mock Test Series',
    short: 'NDA 1 2027',
    examDate: '2027-04-11',
    // Series access and the free SSB Pack both end when the exam day ends (IST).
    endsAt: '2027-04-11T23:59:59+05:30',
    priceInr: 199,
    // Struck-through value of the SSB Pack that is included free (4 months).
    ssbValueInr: 399,
    ssbMonths: 4,
    language: 'English',
    image: '/exams/nda-academy.jpg',
  },
  {
    id: 'nda-2-2027',
    title: 'UPSC NDA 2 2027 Mock Test Series',
    short: 'NDA 2 2027',
    examDate: '2027-09-05',
    endsAt: '2027-09-05T23:59:59+05:30',
    priceInr: 399,
    ssbValueInr: 899,
    ssbMonths: 9,
    language: 'English',
    image: '/exams/nda-2-academy.png',
  },
];

export type ExamSeries = (typeof EXAM_SERIES)[number];
export const getSeries = (id: string) => EXAM_SERIES.find((s) => s.id === id);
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

export type SeriesInfo = ExamSeries & { owned: boolean; tests: MockTestInfo[] };
