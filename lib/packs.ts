// Mini packs: small one-time products. Prices are always read here on the server.
export interface Pack {
  id: string;
  title: string;
  tagline: string;
  priceInr: number;
  days: number;
  minutesPerDay: number;
  freeDays: number[];
  bullets: string[];
}

export const PACKS: Pack[] = [
  {
    id: 'english-30',
    title: 'English Fluency Pack',
    tagline: '30 days. 30 minutes a day. Speak with confidence in your SSB interview.',
    priceInr: 49,
    days: 30,
    minutesPerDay: 30,
    freeDays: [1],
    bullets: [
      '150 interview-ready words with meanings and examples',
      '30 daily speaking drills you can record and play back',
      'Grammar and sentence workouts with instant answers',
      '90 personal interview questions with sample answers',
      'Mock interviews, rapid-fire rounds and a final self-assessment',
    ],
  },
];

export const getPack = (id: string) => PACKS.find((p) => p.id === id);

// Every day is 30 minutes in the same five steps.
export const SESSION_PLAN = [
  { key: 'words', label: 'Word power', minutes: 6 },
  { key: 'language', label: 'Language workout', minutes: 6 },
  { key: 'speak', label: 'Speaking drill', minutes: 10 },
  { key: 'interview', label: 'Interview round', minutes: 6 },
  { key: 'reflect', label: 'Self-check', minutes: 2 },
] as const;

export const ENGLISH_WEEKS = [
  { title: 'Week 1: Foundations', from: 1, to: 7 },
  { title: 'Week 2: Your story and personality', from: 8, to: 14 },
  { title: 'Week 3: Opinions, defence and storytelling', from: 15, to: 21 },
  { title: 'Week 4: Interview mastery', from: 22, to: 30 },
];

export const ENGLISH_TITLES = [
  'Introduce yourself', 'Describe your day', 'Your family', 'Past experiences', 'Education and studies',
  'Future plans', 'Week 1 mock: self-talk', 'Hobbies and interests', 'Strengths and weaknesses', 'Friends and social life',
  'Describing people', 'Describing places', 'Fitness and sports', 'Week 2 mock interview', 'Giving opinions',
  'Disagreeing politely', 'Current affairs basics', 'Armed forces knowledge', 'Storytelling', 'Situations and decisions',
  'Week 3 mock: lecturette', 'Why an officer?', 'Handling pressure questions', 'Leadership and teamwork', 'Failure and learning',
  'Pronunciation and voice', 'Confidence and body language', 'Rapid-fire round', 'Full mock interview', 'Final assessment',
];

export const titlesFor = (packId: string) => (packId === 'english-30' ? ENGLISH_TITLES : []);
