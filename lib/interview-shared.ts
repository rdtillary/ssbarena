/** Client-safe parts of the AI mock interview (no AI calls here). */

export const FREE_INTERVIEWS = 1;
export const MAX_QUESTIONS = 30;

export type Piq = {
  name?: string;
  age?: string;
  hometown?: string;
  entry?: string; // NDA / CDS / AFCAT / TES ...
  service?: string; // Army / Navy / Air Force
  father?: string;
  mother?: string;
  siblings?: string;
  education?: string; // 10th, 12th, college, marks
  currentStudy?: string;
  ncc?: string;
  sports?: string;
  hobbies?: string;
  interests?: string;
  extracurricular?: string;
  responsibilities?: string;
  achievements?: string;
  previousSsb?: string;
  why?: string; // why the armed forces
};

export const PIQ_FIELDS: {
  key: keyof Piq;
  label: string;
  hint: string;
  long?: boolean;
  required?: boolean;
}[] = [
  { key: 'name', label: 'Name', hint: 'First name is enough' },
  { key: 'age', label: 'Age', hint: 'e.g. 19' },
  { key: 'hometown', label: 'Hometown and state', hint: 'e.g. Rewa, Madhya Pradesh', required: true },
  { key: 'entry', label: 'Entry you are applying for', hint: 'e.g. NDA 1 2027, CDS (IMA), AFCAT, TES', required: true },
  { key: 'service', label: 'Service preference', hint: 'e.g. Army > Air Force > Navy' },
  { key: 'father', label: "Father's occupation", hint: 'e.g. Farmer, Govt teacher, Shopkeeper, Late' },
  { key: 'mother', label: "Mother's occupation", hint: 'e.g. Homemaker, Nurse' },
  { key: 'siblings', label: 'Brothers / sisters', hint: 'e.g. Elder sister, B.Sc final year' },
  { key: 'education', label: 'Education and marks', hint: '10th: 86% (CBSE, 2023), 12th: 78% PCM (2025)...', long: true, required: true },
  { key: 'currentStudy', label: 'What are you doing now?', hint: 'e.g. B.Tech 2nd year (ECE), dropper preparing for NDA' },
  { key: 'ncc', label: 'NCC', hint: 'e.g. NCC Army wing, A certificate / None' },
  { key: 'sports', label: 'Sports and games (with level)', hint: 'e.g. Football: school team, district level. Chess: casual', long: true, required: true },
  { key: 'hobbies', label: 'Hobbies', hint: 'e.g. Reading novels, sketching, cooking', long: true, required: true },
  { key: 'interests', label: 'Interests', hint: 'e.g. Space tech, military history, cricket stats', long: true },
  { key: 'extracurricular', label: 'Extra-curricular activities', hint: 'e.g. Debate, school band, NSS', long: true },
  { key: 'responsibilities', label: 'Positions of responsibility', hint: 'e.g. Class monitor (Class 9), house captain (Class 12)', long: true },
  { key: 'achievements', label: 'Achievements / awards', hint: 'e.g. 2nd in inter-school quiz', long: true },
  { key: 'previousSsb', label: 'Previous SSB attempts', hint: 'e.g. None, or 11 SSB Allahabad 2025: conference out' },
  { key: 'why', label: 'Why do you want to join the forces?', hint: 'In a line or two, in your own words', long: true },
];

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
