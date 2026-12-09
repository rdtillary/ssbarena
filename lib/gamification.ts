// Points, badges and daily tasks. Everything is worked out from real activity
// (the community_rows row from supabase/migrations/20261209_gamification.sql).

export type MemberStats = {
  handle: string;
  name: string;
  avatar: number;
  joined_at: string;
  is_pro: boolean;
  ppdt: number;
  olq: number;
  best_olq: number | null;
  oir: number;
  wat: number;
  tat: number;
  srt: number;
  csss: number;
  opam: number;
  lecturette: number;
  mock: number;
  tasks: number;
  physical: number;
  full_days: number;
  active_days: number;
  best_streak: number;
  current_streak: number;
  last_active: string | null;
};

export type Badge = {
  id: string;
  emoji: string;
  name: string;
  hint: string;
  /** Tailwind gradient classes for the badge disc. */
  color: string;
  earned: (s: MemberStats) => boolean;
};

const tests = (s: MemberStats) =>
  s.ppdt + s.oir + s.wat + s.tat + s.srt + s.csss + s.opam + s.lecturette + s.mock;
const drillTypes = (s: MemberStats) =>
  [s.ppdt, s.oir, s.wat, s.tat, s.srt, s.lecturette, s.mock, s.csss + s.opam].filter((n) => n > 0).length;

const FOUNDING_BEFORE = Date.parse('2027-01-01T00:00:00+05:30');

// Generous on purpose: one PPDT already earns several badges.
export const BADGES: Badge[] = [
  { id: 'enlisted', emoji: '🎖️', name: 'Enlisted', hint: 'Joined SSB Arena', color: 'from-sky-400 to-indigo-500', earned: () => true },
  { id: 'founder', emoji: '🏛️', name: 'Founding Cadet', hint: 'Joined in 2026', color: 'from-amber-300 to-orange-500', earned: (s) => Date.parse(s.joined_at) < FOUNDING_BEFORE },
  { id: 'first_step', emoji: '👣', name: 'First Step', hint: 'Gave your first test', color: 'from-emerald-300 to-teal-500', earned: (s) => tests(s) >= 1 },
  { id: 'storyteller', emoji: '📖', name: 'Storyteller', hint: 'Completed a PPDT', color: 'from-pink-400 to-rose-500', earned: (s) => s.ppdt >= 1 },
  { id: 'gd_ready', emoji: '🗣️', name: 'GD Ready', hint: 'Narrated a PPDT story', color: 'from-violet-400 to-purple-600', earned: (s) => s.ppdt >= 1 },
  { id: 'officer_spark', emoji: '✨', name: 'Officer Spark', hint: 'Took your first step towards the SSB', color: 'from-yellow-300 to-amber-500', earned: (s) => tests(s) >= 1 },
  { id: 'ppdt_5', emoji: '🖼️', name: 'Picture Pro', hint: '5 PPDTs', color: 'from-fuchsia-400 to-pink-600', earned: (s) => s.ppdt >= 5 },
  { id: 'ppdt_15', emoji: '🏅', name: 'PPDT Veteran', hint: '15 PPDTs', color: 'from-rose-400 to-red-600', earned: (s) => s.ppdt >= 15 },
  { id: 'olq', emoji: '🧭', name: 'OLQ Explorer', hint: 'Got a 15-OLQ report', color: 'from-cyan-300 to-blue-500', earned: (s) => s.olq >= 1 },
  { id: 'olq_70', emoji: '🦅', name: 'Officer Material', hint: '70%+ OLQ score', color: 'from-amber-300 to-yellow-600', earned: (s) => (s.best_olq ?? 0) >= 70 },
  { id: 'oir', emoji: '🧠', name: 'Sharp Mind', hint: 'Gave an OIR test', color: 'from-indigo-300 to-blue-600', earned: (s) => s.oir >= 1 },
  { id: 'oir_5', emoji: '⚡', name: 'Quick Thinker', hint: '5 OIR tests', color: 'from-yellow-300 to-orange-500', earned: (s) => s.oir >= 5 },
  { id: 'wat', emoji: '✍️', name: 'Word Warrior', hint: 'Gave a WAT', color: 'from-lime-300 to-green-600', earned: (s) => s.wat >= 1 },
  { id: 'srt', emoji: '🛡️', name: 'Situation Solver', hint: 'Gave an SRT', color: 'from-teal-300 to-cyan-600', earned: (s) => s.srt >= 1 },
  { id: 'tat', emoji: '🎭', name: 'Thematic Mind', hint: 'Gave a TAT', color: 'from-orange-300 to-red-500', earned: (s) => s.tat >= 1 },
  { id: 'lecturette', emoji: '🎤', name: 'Orator', hint: 'Gave a lecturette', color: 'from-purple-300 to-indigo-600', earned: (s) => s.lecturette >= 1 },
  { id: 'mock', emoji: '📝', name: 'Exam Ready', hint: 'Took a mock test', color: 'from-blue-300 to-sky-600', earned: (s) => s.mock >= 1 },
  { id: 'all_round', emoji: '🌟', name: 'All-Rounder', hint: '3 different drills', color: 'from-pink-300 to-violet-600', earned: (s) => drillTypes(s) >= 3 },
  { id: 'tests_10', emoji: '🎯', name: 'Sharpshooter', hint: '10 tests in total', color: 'from-red-300 to-rose-600', earned: (s) => tests(s) >= 10 },
  { id: 'tests_50', emoji: '🏆', name: 'Arena Legend', hint: '50 tests in total', color: 'from-amber-200 to-amber-600', earned: (s) => tests(s) >= 50 },
  { id: 'streak_3', emoji: '🔥', name: 'On Fire', hint: '3-day streak', color: 'from-orange-300 to-red-500', earned: (s) => s.best_streak >= 3 },
  { id: 'streak_7', emoji: '🚀', name: 'Week Warrior', hint: '7-day streak', color: 'from-sky-300 to-indigo-600', earned: (s) => s.best_streak >= 7 },
  { id: 'streak_30', emoji: '👑', name: 'Unstoppable', hint: '30-day streak', color: 'from-yellow-200 to-amber-500', earned: (s) => s.best_streak >= 30 },
  { id: 'days_5', emoji: '📅', name: 'Regular', hint: 'Active on 5 days', color: 'from-emerald-300 to-green-600', earned: (s) => s.active_days >= 5 },
  { id: 'fit', emoji: '💪', name: 'Fit to Fight', hint: 'Logged physical training', color: 'from-green-300 to-emerald-600', earned: (s) => s.physical >= 1 },
  { id: 'fit_7', emoji: '🏃', name: 'Iron Body', hint: '7 days of physical training', color: 'from-lime-300 to-emerald-600', earned: (s) => s.physical >= 7 },
  { id: 'tasks', emoji: '✅', name: 'Task Master', hint: 'Finished all daily tasks', color: 'from-teal-300 to-emerald-600', earned: (s) => s.full_days >= 1 },
  { id: 'pro', emoji: '💎', name: 'Pro Cadet', hint: 'SSB Arena Pro', color: 'from-cyan-200 to-sky-500', earned: (s) => s.is_pro },
];

export const earnedBadges = (s: MemberStats) => BADGES.filter((b) => b.earned(s));

export const POINTS = { ppdt: 30, test: 20, lecturette: 25, mock: 25, olq: 10, task: 10, fullDay: 20, activeDay: 5, badge: 25 };

export function pointsFor(s: MemberStats) {
  return (
    s.ppdt * POINTS.ppdt +
    (s.oir + s.wat + s.tat + s.srt + s.csss + s.opam) * POINTS.test +
    s.lecturette * POINTS.lecturette +
    s.mock * POINTS.mock +
    s.olq * POINTS.olq +
    s.tasks * POINTS.task +
    s.full_days * POINTS.fullDay +
    s.active_days * POINTS.activeDay +
    earnedBadges(s).length * POINTS.badge
  );
}

/** Rank title from points. */
export function rankFor(points: number) {
  const ranks: [number, string][] = [
    [5000, 'General'],
    [3000, 'Brigadier'],
    [2000, 'Colonel'],
    [1200, 'Major'],
    [700, 'Captain'],
    [350, 'Lieutenant'],
    [150, 'Cadet Captain'],
    [0, 'Cadet'],
  ];
  return ranks.find(([min]) => points >= min)![1];
}

// ---- Daily tasks (about 30 minutes in total) ----

export type DailyTask = {
  key: string;
  title: string;
  detail: string;
  minutes: number;
  emoji: string;
  /** Ticked automatically when a test is saved. */
  auto?: boolean;
  href?: string;
};

export const PHYSICAL_TASK: DailyTask = {
  key: 'physical',
  emoji: '💪',
  title: 'Physical training',
  detail: '2 km run, or 30 push-ups + 40 squats + 1 min plank. Mark it yourself when done.',
  minutes: 15,
};

export const DRILL_TASK: DailyTask = {
  key: 'drill',
  emoji: '🎯',
  title: 'One SSB drill',
  detail: 'Give any PPDT, OIR, WAT, SRT, TAT, lecturette or mock test. Ticks itself when you finish.',
  minutes: 8,
  auto: true,
  href: '/?tab=ssb',
};

// Keep these keys in step with complete_daily_task() in the SQL migration.
export const DAILY_MINI_TASKS: DailyTask[] = [
  { key: 'news', emoji: '📰', title: 'Headlines', detail: "Read today's top 5 national news headlines.", minutes: 4 },
  { key: 'gk5', emoji: '🌍', title: '5 GK facts', detail: 'Learn 5 defence or GK facts and say them out loud.', minutes: 3 },
  { key: 'olq_note', emoji: '🧭', title: 'OLQ diary', detail: 'Write 2 lines on where you showed initiative or responsibility today.', minutes: 3 },
  { key: 'speak2', emoji: '🎙️', title: '2-minute talk', detail: 'Speak for 2 minutes on any topic in front of a mirror.', minutes: 3, href: '/lecturette' },
  { key: 'srt3', emoji: '🛡️', title: '3 quick SRTs', detail: "Answer 3 situations from today's SRT page.", minutes: 4, href: '/srt-practice-today' },
  { key: 'wat5', emoji: '✍️', title: '5 WAT words', detail: "Write sentences for 5 words from today's WAT page.", minutes: 4, href: '/wat-practice-today' },
  { key: 'posture', emoji: '🧍', title: 'Posture check', detail: 'Stand straight, shoulders back, for 2 minutes. Practise your walk-in.', minutes: 2 },
  { key: 'read_editorial', emoji: '📚', title: 'One editorial', detail: 'Read one newspaper editorial and note its main point.', minutes: 5 },
  { key: 'self_intro', emoji: '🙋', title: 'Self-introduction', detail: 'Practise your SSB self-introduction once, out loud.', minutes: 3 },
  { key: 'plan_tomorrow', emoji: '🗓️', title: 'Plan tomorrow', detail: "Write tomorrow's 3 most important tasks.", minutes: 2 },
  { key: 'map_drill', emoji: '🗺️', title: 'Map drill', detail: 'Find 3 places from today’s news on a map of India.', minutes: 3 },
  { key: 'vocab5', emoji: '🔤', title: '5 new words', detail: 'Learn 5 new English words and use each in a sentence.', minutes: 3 },
  { key: 'breathing', emoji: '🌬️', title: 'Calm mind', detail: '3 minutes of slow breathing before your practice.', minutes: 3 },
  { key: 'oir_question', emoji: '🧩', title: 'OIR question', detail: "Solve today's OIR question of the day.", minutes: 2, href: '/oir-question-of-the-day' },
];

/** Today's 4 tasks: physical, one drill and two mini tasks that change every day. */
export function dailyTasksFor(day: string): DailyTask[] {
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 86400000);
  const pool = DAILY_MINI_TASKS;
  const a = n % pool.length;
  const b = (a + 1 + (n % (pool.length - 1))) % pool.length;
  return [PHYSICAL_TASK, DRILL_TASK, pool[a], pool[b]];
}

export const TASKS_PER_DAY = 4;

// ---- Live feed wording ----

export type FeedEvent = { at: string; kind: string; detail: string | null; name: string; avatar: number };

const TEST_NAMES: Record<string, string> = {
  OIR: 'an OIR test',
  WAT: 'a WAT',
  TAT: 'a TAT',
  SRT: 'an SRT',
  CSSS: 'a CSSS drill',
  OPAM: 'an OPAM drill',
};

/** The sentence after the name. "just" only for things that happened in the last 2 hours. */
export function feedText(e: FeedEvent) {
  const fresh = Date.now() - Date.parse(e.at) < 2 * 3600 * 1000;
  const j = fresh ? 'just ' : '';
  switch (e.kind) {
    case 'olq':
      return `got ${e.detail}% OLQ score in PPDT`;
    case 'ppdt':
      return `${j}completed a PPDT`;
    case 'test':
      return `${j}gave ${TEST_NAMES[e.detail || ''] || 'a test'}`;
    case 'lecturette':
      return `${j}gave a lecturette`;
    case 'mock':
      return `${j}took a mock test`;
    case 'physical':
      return `${j}did physical training`;
    case 'all_tasks':
      return fresh ? "just completed all of today's tasks" : 'completed all daily tasks';
    case 'joined':
      return `${j}joined SSB Arena`;
    case 'pro':
      return `${j}bought Pro`;
    default:
      return `${j}practised on SSB Arena`;
  }
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
