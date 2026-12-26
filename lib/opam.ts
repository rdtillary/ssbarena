// OPAM practice (Objective Personality Assessment Measure).
// Original practice statements, not the official test. A leading "-" marks a reverse-keyed statement.

import { OPAM_EXTRA, OPAM_EXTRA_IDEAL } from './opam-sets';

export const OPAM_QUALITIES: { name: string; items: string[] }[] = [
  { name: 'Effective Intelligence', items: [
    'I can find a workable solution with whatever resources are at hand.',
    'When a plan fails, I quickly think of another way.',
    'I apply what I learnt in one situation to a new one.',
    'In a practical problem, I see what needs doing first.',
    'I enjoy fixing everyday problems myself.',
    'I can improvise when the right tool is missing.',
    'People come to me when something practical goes wrong.',
    'I learn a new task quickly by doing it.',
    '-I feel stuck when a problem has no standard method.',
    '-I usually wait for someone else to suggest a way out.',
    '-Unfamiliar situations leave me confused for a long time.',
    '-I find it hard to turn an idea into action.',
  ] },
  { name: 'Reasoning Ability', items: [
    'I look for the cause of a problem before acting on it.',
    'I check facts before accepting a claim.',
    'I can explain why I reached a conclusion.',
    'I compare the pros and cons of important choices.',
    'I notice when an argument does not add up.',
    'I enjoy puzzles and problems that need logic.',
    'I can separate relevant details from irrelevant ones.',
    'I change my view when the evidence calls for it.',
    '-I often believe things without questioning them.',
    '-My decisions mostly depend on my mood.',
    '-I find it tiring to think a problem through step by step.',
    '-I jump to conclusions from a single incident.',
  ] },
  { name: 'Organizing Ability', items: [
    'I plan my work before I begin it.',
    'In group work, I help divide tasks by each person\'s strength.',
    'I set priorities when there is too much to do.',
    'I keep track of time and resources in a project.',
    'I think ahead about what could go wrong.',
    'I have organised an event, team activity or trip.',
    'I keep my things and notes in order.',
    'I follow up to see that planned work actually gets done.',
    '-I often start things at the last minute.',
    '-I lose track when several tasks run together.',
    '-I prefer to see what happens rather than plan.',
    '-I frequently forget things I had to arrange.',
  ] },
  { name: 'Power of Expression', items: [
    'I can explain my idea clearly to others.',
    'I speak up in group discussions.',
    'I adjust my words to suit the listener.',
    'I stay on the point when I speak.',
    'People understand my instructions the first time.',
    'I am comfortable speaking before an audience.',
    'I can put my feelings into words without offending.',
    'I organise my thoughts before I present them.',
    '-I keep quiet even when I have something useful to say.',
    '-I struggle to find words in front of strangers.',
    '-Others often misunderstand what I meant.',
    '-I avoid occasions where I may have to speak.',
  ] },
  { name: 'Social Adaptability', items: [
    'I make friends easily in a new place.',
    'I am comfortable with people from different backgrounds.',
    'I adjust to new rules without much trouble.',
    'I respect customs that differ from mine.',
    'I can start a conversation with a stranger.',
    'I settle quickly in a new school, hostel or job.',
    'I can get along with people I do not fully agree with.',
    'I notice how others feel and respond to it.',
    '-Changes in my surroundings upset me for a long time.',
    '-I prefer to deal only with people I already know.',
    '-I find shared living arrangements very difficult.',
    '-I often feel out of place in a new group.',
  ] },
  { name: 'Co-operation', items: [
    'I help teammates even when it is not my job.',
    'I accept a group decision and work for it.',
    'I share credit with others.',
    'I put the team\'s aim above my own recognition.',
    'I listen to others\' suggestions with an open mind.',
    'I willingly take a supporting role when needed.',
    'I share useful information with classmates or colleagues.',
    'I try to settle differences within a team.',
    '-I would rather do everything alone.',
    '-I lose interest if my idea is not chosen.',
    '-I help others mainly when there is something in it for me.',
    '-I find it hard to work with slower people.',
  ] },
  { name: 'Sense of Responsibility', items: [
    'I finish what I promise to do.',
    'I admit my mistakes openly.',
    'I do my duty even when nobody is checking.',
    'I am punctual for commitments.',
    'I take care of things lent to me.',
    'I put important duties before entertainment.',
    'My family relies on me for certain tasks.',
    'I accept my share of blame when a team fails.',
    '-I often give excuses for unfinished work.',
    '-I leave tasks halfway when they become boring.',
    '-When things go wrong, it is usually someone else\'s fault.',
    '-I need repeated reminders to complete my work.',
  ] },
  { name: 'Initiative', items: [
    'I start useful work without being told.',
    'I am among the first to volunteer.',
    'I suggest improvements to how things are done.',
    'I take the first step when others hesitate.',
    'I like trying activities that are new to me.',
    'I have started something that others later joined.',
    'I look for opportunities instead of waiting for them.',
    'In an emergency, I act while others are still watching.',
    '-I wait for clear instructions before doing anything.',
    '-I let others go first in an unfamiliar task.',
    '-I rarely suggest new ideas.',
    '-I avoid extra work if no one asks me.',
  ] },
  { name: 'Self Confidence', items: [
    'I believe I can handle most challenges.',
    'I can hold my opinion politely when others disagree.',
    'I take on tasks that stretch my ability.',
    'I recover quickly after criticism.',
    'I am comfortable meeting senior people.',
    'I trust my preparation during an exam or interview.',
    'I accept leadership when it is offered.',
    'I can ask questions without worrying about looking foolish.',
    '-I doubt myself even after preparing well.',
    '-I need others\' approval before I act.',
    '-I give up the idea of competing if others seem better.',
    '-A small failure makes me feel incapable.',
  ] },
  { name: 'Speed of Decision', items: [
    'I can decide quickly when time is short.',
    'I act on the information available instead of waiting for all of it.',
    'Once I decide, I move ahead.',
    'I stay clear-headed when a choice is urgent.',
    'I can pick between two good options without long delay.',
    'Others look to me when a quick call is needed.',
    'I judge which decisions need time and which do not.',
    'I rarely miss chances because of hesitation.',
    '-I keep changing my mind after deciding.',
    '-I postpone decisions as long as I can.',
    '-I freeze when asked to choose on the spot.',
    '-I ask many people before making small choices.',
  ] },
  { name: 'Determination', items: [
    'I keep working towards a goal despite setbacks.',
    'I finish difficult tasks even when progress is slow.',
    'I have stuck to a routine for months to reach a target.',
    'Failure makes me try harder.',
    'I stay focused on long-term goals.',
    'I find another route rather than abandon the aim.',
    'I can resist distractions when something matters.',
    'I complete a course or activity once I join it.',
    '-I lose interest when results take time.',
    '-I quit after a couple of failed attempts.',
    '-My goals change very often.',
    '-I drop my plans when friends suggest something more fun.',
  ] },
  { name: 'Courage', items: [
    'I speak the truth even when it is uncomfortable.',
    'I stand by someone who is being treated unfairly.',
    'I take sensible risks to achieve something worthwhile.',
    'I face the things I fear instead of avoiding them.',
    'I stay composed in a dangerous situation.',
    'I can say no to my group when they are wrong.',
    'I own up before anyone finds out.',
    'I try adventurous activities after learning the safety rules.',
    '-I avoid anything that carries a chance of failure.',
    '-I stay silent when I see something clearly wrong.',
    '-I panic when something sudden happens.',
    '-I give in to pressure even when I disagree.',
  ] },
  { name: 'Stamina', items: [
    'I can work for long hours without losing quality.',
    'I exercise or play a sport regularly.',
    'I stay mentally fresh through a demanding day.',
    'I cope well with heat, travel or an irregular schedule.',
    'I keep going when I am tired but the task matters.',
    'I enjoy physically demanding activities.',
    'I recover quickly after hard work.',
    'I can concentrate for a long stretch of study.',
    '-I tire out much sooner than my friends.',
    '-I skip physical activity whenever I can.',
    '-Long tasks leave me irritable very quickly.',
    '-I need frequent breaks to finish ordinary work.',
  ] },
  { name: 'Liveliness', items: [
    'I stay cheerful in difficult times.',
    'My presence lifts the mood of a group.',
    'I can see the lighter side of a problem.',
    'I join cultural or group activities with enthusiasm.',
    'I encourage friends who are feeling low.',
    'I bounce back quickly from a bad day.',
    'I approach new days with energy.',
    'I can laugh at my own small mistakes.',
    '-I often feel gloomy without a clear reason.',
    '-Setbacks keep me upset for many days.',
    '-I find group fun uninteresting.',
    '-I complain a lot when conditions are uncomfortable.',
  ] },
  { name: 'Keenness to Excel', items: [
    'I try to better my own previous performance.',
    'I ask for feedback so that I can improve.',
    'I put effort into doing things well, not just done.',
    'I read or practise beyond what is required.',
    'I set targets that challenge me.',
    'I study how good performers work.',
    'I take pride in the quality of my work.',
    'I keep learning new skills.',
    '-Passing is good enough for me.',
    '-I rarely review where I went wrong.',
    '-I avoid goals that need a lot of extra effort.',
    '-I am satisfied doing the same level of work every time.',
  ] },
];

// "Too good to be true" statements: strongly agreeing with many suggests image management.
const IDEAL = [
  'I have never told a lie, even a small one.', 'I have never been late for anything.',
  'I have never felt jealous of anyone.', 'I like every person I meet.',
  'I have never lost my temper.', 'I never make mistakes in important work.',
  'I have never wished to avoid a duty.', 'I have never spoken about anyone behind their back.',
  'I always know the right answer to a problem.', 'I have never felt nervous in my life.',
  'I have never broken any rule.', 'I never feel lazy.',
  'I have never judged anyone too quickly.', 'I enjoy every task I am ever given.',
  'I have never regretted anything I said.',
];

export const OPAM_CHOICES = ['Strongly disagree', 'Disagree', 'Agree', 'Strongly agree'];

export interface OpamItem {
  text: string;
  quality: number | null; // null = idealised-answer check
  reverse: boolean;
}

export interface OpamTest {
  id: number;
  title: string;
  is_free: boolean;
  perQuality: number;
  ideal: number;
  minutes: number;
  set?: number; // index into OPAM_EXTRA: a test with its own statements
}

export const OPAM_TESTS: OpamTest[] = [
  { id: 1, title: 'OPAM Short Practice', is_free: true, perQuality: 3, ideal: 5, minutes: 15 },
  { id: 2, title: 'OPAM Full Test A', is_free: false, perQuality: 7, ideal: 15, minutes: 40 },
  { id: 3, title: 'OPAM Full Test B', is_free: false, perQuality: 7, ideal: 15, minutes: 40 },
  { id: 4, title: 'OPAM Full Test C', is_free: false, perQuality: 7, ideal: 15, minutes: 40 },
  // Tests D to I each have their own statements in opam-sets.ts.
  ...['D', 'E', 'F', 'G', 'H', 'I'].map((letter, set) => ({
    id: 5 + set, title: `OPAM Full Test ${letter}`, is_free: false, perQuality: 7, ideal: 15, minutes: 40, set,
  })),
];

export const getOpamTest = (id: number) => OPAM_TESTS.find((t) => t.id === id);
export const opamCount = (t: OpamTest) => t.perQuality * OPAM_QUALITIES.length + t.ideal;

export function buildOpam(t: OpamTest): OpamItem[] {
  // Tests 1 to 4 each take a different mix of the 8 direct and 4 reverse statements per quality.
  const reverseCount = t.perQuality === 3 ? 1 : 3;
  const directCount = t.perQuality - reverseCount;
  const shift = t.id - 1;
  const rounds: OpamItem[][] = Array.from({ length: t.perQuality }, () => []);
  OPAM_QUALITIES.forEach((q, qi) => {
    const direct = q.items.slice(0, 8);
    const reverse = q.items.slice(8);
    const own = t.set === undefined ? null : OPAM_EXTRA[qi][t.set];
    const picked = own ? own.map((s) => ({ s, reverse: s.startsWith('-') })) : [
      ...Array.from({ length: directCount }, (_, k) => ({ s: direct[(shift * 3 + k) % 8], reverse: false })),
      ...Array.from({ length: reverseCount }, (_, k) => ({ s: reverse[(shift + k) % 4], reverse: true })),
    ];
    picked.forEach((p, k) => {
      rounds[(k + qi) % t.perQuality].push({ text: p.s.replace(/^-/, ''), quality: qi, reverse: p.reverse });
    });
  });
  const items = rounds.flat();
  const gap = Math.floor(items.length / t.ideal);
  const ideal = t.set === undefined ? IDEAL : OPAM_EXTRA_IDEAL[t.set % OPAM_EXTRA_IDEAL.length];
  const idealShift = t.set === undefined ? shift * 5 : 0;
  for (let i = t.ideal - 1; i >= 0; i--) {
    items.splice(i * gap + 3, 0, { text: ideal[(i + idealShift) % ideal.length], quality: null, reverse: false });
  }
  return items;
}

// answers: 0..3, or null if unanswered
export function analyseOpam(items: OpamItem[], answers: (number | null)[]) {
  const qualities = OPAM_QUALITIES.map((q, qi) => {
    const direct: number[] = [];
    const reverse: number[] = [];
    items.forEach((it, i) => {
      const a = answers[i];
      if (it.quality !== qi || a == null) return;
      (it.reverse ? reverse : direct).push(it.reverse ? 3 - a : a);
    });
    const all = [...direct, ...reverse];
    const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
    return {
      name: q.name,
      score: all.length ? Math.round((mean(all) / 3) * 100) : null,
      // How far direct and reverse statements disagree (0 = fully consistent).
      gap: direct.length && reverse.length ? Math.abs(mean(direct) - mean(reverse)) / 3 : null,
    };
  });
  const gaps = qualities.map((q) => q.gap).filter((g): g is number => g !== null);
  const consistency = gaps.length ? Math.round((1 - gaps.reduce((a, b) => a + b, 0) / gaps.length) * 100) : null;
  const answered = answers.filter((a) => a != null).length;
  const idealAnswers = items.map((it, i) => (it.quality === null ? answers[i] : null)).filter((a): a is number => a != null);
  const idealised = idealAnswers.length ? Math.round((idealAnswers.filter((a) => a === 3).length / idealAnswers.length) * 100) : 0;
  let run = 0;
  let longestRun = 0;
  answers.forEach((a, i) => {
    run = a != null && a === answers[i - 1] ? run + 1 : a != null ? 1 : 0;
    longestRun = Math.max(longestRun, run);
  });
  const flags: string[] = [];
  if (answered < items.length * 0.9) flags.push(`${items.length - answered} statements were left unanswered, so scores are less reliable.`);
  if (consistency !== null && consistency < 70) flags.push('Several answers contradict each other. Read each statement fully and answer as you really are.');
  if (idealised >= 40) flags.push('Many "too perfect" statements were strongly agreed with. This can look like an attempt to impress.');
  if (longestRun >= 12) flags.push(`The same option was chosen ${longestRun} times in a row.`);
  const ranked = qualities.filter((q) => q.score !== null).sort((a, b) => b.score! - a.score!);
  return { qualities, consistency, idealised, answered, total: items.length, flags, strengths: ranked.slice(0, 3), growth: ranked.slice(-3).reverse() };
}
