// Writes chapter-set changes from planSets to the database (server only).
import { PAPERS } from '@/lib/chapters';
import { planSets } from '@/lib/chapter-build';

export async function saveChapterSets(admin: any, changed: any[], plan: ReturnType<typeof planSets>['plan'], remove: number[]) {
  const check = ({ error }: any) => { if (error) throw new Error(error.message); };
  for (const t of changed) {
    check(await admin.from('mock_tests').update({ questions: t.questions }).eq('id', t.id));
  }
  for (const p of plan) {
    const meta = PAPERS[p.chapter.paper];
    const row = {
      paper: meta.label,
      duration_minutes: Math.ceil(p.questions.length * meta.minutesPerQ),
      marks_correct: meta.marksCorrect,
      marks_wrong: meta.marksWrong,
      questions: p.questions,
    };
    if (p.id) {
      // Old answers no longer line up with this set, so those attempts are cleared.
      if (p.reset) check(await admin.from('mock_attempts').delete().eq('test_id', p.id));
      check(await admin.from('mock_tests').update(row).eq('id', p.id));
    } else {
      check(await admin.from('mock_tests').insert({ ...row, series_id: p.series_id, title: p.title, is_free: false, is_published: true, sort_order: 500 }));
    }
  }
  if (remove.length) {
    check(await admin.from('mock_attempts').delete().in('test_id', remove));
    check(await admin.from('mock_tests').delete().in('id', remove));
  }
}
