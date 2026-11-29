// Saves CSSS / OPAM attempts: always on this device (for the trend), and to the Vault when signed in.
export interface HistoryEntry {
  testId: string;
  title: string;
  score: number;
  date: string;
}

const key = (kind: string, userId: string) => `ssb_arena_${kind}_history_${userId}`;

export function readHistory(kind: string, userId: string): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(key(kind, userId)) || '[]');
  } catch {
    return [];
  }
}

export async function saveAttempt(
  supabase: any,
  kind: 'CSSS' | 'OPAM',
  entry: HistoryEntry,
  row: { scenario_id: number; total_score: number; max_score: number; payload: unknown }
) {
  let userId = 'guest';
  let saved = false;
  try {
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      userId = data.user.id;
      const { error } = await supabase.from('user_attempts').insert({
        user_id: userId,
        attempt_type: kind,
        scenario_title: entry.title,
        story_score: 0,
        narration_score: 0,
        ...row,
      });
      if (error) console.error(`Could not save ${kind} attempt`, error.message);
      saved = !error;
    }
  } catch (err) {
    console.error(err);
  }
  const history = [...readHistory(kind, userId), entry].slice(-30);
  try {
    localStorage.setItem(key(kind, userId), JSON.stringify(history));
  } catch {}
  return { history, saved };
}
