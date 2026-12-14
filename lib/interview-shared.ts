/** Client-safe parts of the AI mock interview (no AI calls here). */

export const FREE_INTERVIEWS = 1;
export const MAX_QUESTIONS = 30;

export type Piq = {
  entry?: string;
  service?: string;
  hometown?: string;
  education?: string; // current level
  marks?: string;
  father?: string;
  mother?: string;
  sports?: string; // comma list
  sportsLevel?: string;
  hobbies?: string; // comma list
  ncc?: string;
  responsibilities?: string; // comma list
  previousSsb?: string;
};

export type PiqField = {
  key: keyof Piq;
  label: string;
  kind: 'select' | 'multi' | 'text';
  options?: string[];
  hint?: string;
  required?: boolean;
  half?: boolean; // sits beside the next field on wider screens
};

/** Short PIQ: only what the IO's questions and the assessment use. Mostly taps, little typing. */
export const PIQ_FIELDS: PiqField[] = [
  {
    key: 'entry',
    label: 'Entry',
    kind: 'select',
    required: true,
    half: true,
    options: ['NDA', 'CDS (IMA)', 'CDS (OTA)', 'CDS (INA)', 'CDS (AFA)', 'AFCAT', 'TES (10+2)', 'Navy B.Tech (10+2)', 'NCC Special Entry', 'TGC / SSC Tech', 'Territorial Army', 'Other'],
  },
  { key: 'service', label: 'First choice of service', kind: 'select', half: true, options: ['Army', 'Navy', 'Air Force'] },
  { key: 'hometown', label: 'Hometown', kind: 'text', required: true, hint: 'City, State e.g. Rewa, MP' },
  {
    key: 'education',
    label: 'Education right now',
    kind: 'select',
    required: true,
    half: true,
    options: ['In Class 11', 'In Class 12', '12th passed (dropper)', 'In college (UG)', 'Graduate', 'Post-graduate', 'Working'],
  },
  { key: 'marks', label: 'Marks', kind: 'text', half: true, hint: '10th 86%, 12th 78%' },
  {
    key: 'father',
    label: "Father's work",
    kind: 'select',
    half: true,
    options: ['Farmer', 'Govt job', 'Armed forces / Ex-serviceman', 'Police / CAPF', 'Teacher', 'Business / Shop', 'Private job', 'Doctor / Engineer', 'Daily wage', 'Late', 'Other'],
  },
  {
    key: 'mother',
    label: "Mother's work",
    kind: 'select',
    half: true,
    options: ['Homemaker', 'Govt job', 'Teacher', 'Private job', 'Business', 'Doctor / Nurse', 'Late', 'Other'],
  },
  {
    key: 'sports',
    label: 'Sports you play',
    kind: 'multi',
    required: true,
    options: ['Cricket', 'Football', 'Volleyball', 'Basketball', 'Kabaddi', 'Badminton', 'Hockey', 'Athletics / Running', 'Chess', 'Swimming', 'Gym / Fitness', 'Yoga', 'None'],
  },
  {
    key: 'sportsLevel',
    label: 'Highest level played',
    kind: 'select',
    options: ['Just for fun', 'School / college team', 'District', 'State', 'National'],
  },
  {
    key: 'hobbies',
    label: 'Hobbies',
    kind: 'multi',
    required: true,
    options: ['Reading', 'Music', 'Singing', 'Drawing / Sketching', 'Writing', 'Cooking', 'Gardening', 'Photography', 'Travelling', 'Dancing', 'Movies / Series', 'Gaming', 'Social service'],
  },
  {
    key: 'responsibilities',
    label: 'Responsibilities held',
    kind: 'multi',
    options: ['Class monitor', 'House captain', 'Sports captain', 'School / college head', 'Club / NSS head', 'Event organiser', 'None'],
  },
  { key: 'ncc', label: 'NCC', kind: 'select', half: true, options: ['No NCC', 'NCC cadet', 'A certificate', 'B certificate', 'C certificate'] },
  { key: 'previousSsb', label: 'SSB attempts before', kind: 'select', half: true, options: ['This is my first', '1', '2', '3 or more'] },
];

/** A multi-pick field's value: chips that match the options, the rest as typed extras. */
export function splitMulti(value: string | undefined, options: string[]) {
  const parts = (value || '').split(',').map((s) => s.trim()).filter(Boolean);
  return {
    picked: parts.filter((p) => options.includes(p)),
    other: parts.filter((p) => !options.includes(p)).join(', '),
  };
}

export const joinMulti = (picked: string[], other: string) =>
  [...picked, ...other.split(',').map((s) => s.trim()).filter(Boolean)].join(', ');

export const AREAS = [
  'Opening',
  'Education',
  'Family',
  'Hobbies',
  'Interests',
  'Sports',
  'Responsibilities',
  'Motivation',
  'Self-awareness',
  'Situational',
  'General awareness',
  'Previous SSB',
  'Cross-question',
] as const;

export type InterviewQuestion = { q: string; area: string; why?: string; followup?: boolean };

export type AnswerFeedback = { score: number; comment: string; tip: string };

export type InterviewReport = {
  scores: Record<string, number>;
  remarks: Record<string, string>;
  overall: number; // 0-100
  impression: string; // short IO verdict line
  summary: string;
  strengths: string[];
  improvements: string[];
  consistency: string[]; // where answers and PIQ do not match, or shallow claims
  communication: string;
  perAnswer: AnswerFeedback[];
  generated_at: string;
};

export const answered = (answers: string[]) => answers.filter((a) => a && a.trim().split(/\s+/).length >= 3).length;
