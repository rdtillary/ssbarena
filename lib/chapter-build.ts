// Pure logic: read Gemini's code, tag questions, and lay out the chapter sets.
import { CHAPTERS, PAPERS, SET_SIZE, examOf, getChapter, parseSetTitle, setTitle, Chapter } from '@/lib/chapters';

export interface SourceTest { id: number; series_id: string; title: string; questions: any[] }
export interface SetRow { id: number; series_id: string; title: string; questions: any[] }

/** Every top-level {...} in the pasted text, so several replies (with ``` fences) can be pasted together. */
function jsonObjects(text: string) {
  const out: any[] = [];
  let depth = 0, start = -1, inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"' && depth) inString = true;
    else if (ch === '{') { if (!depth++) start = i; }
    else if (ch === '}' && depth && !--depth) out.push(JSON.parse(text.slice(start, i + 1)));
  }
  return out;
}

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Applies the code to the source tests (mutates their questions). */
export function applyCode(text: string, tests: SourceTest[]) {
  let blocks: any[];
  try { blocks = jsonObjects(text); } catch { throw new Error('The code is not valid JSON. Copy Gemini’s whole code block again.'); }
  const entries = blocks.flatMap((b) => (Array.isArray(b?.tests) ? b.tests : []));
  if (!entries.length) throw new Error('No tests found in the code.');

  const warnings: string[] = [];
  const changed = new Set<number>();
  let tagged = 0;
  for (const e of entries) {
    // The title decides; the id is only trusted when the title is missing or agrees.
    const byTitle = tests.filter((t) => norm(t.title) === norm(e.title));
    const test = byTitle.find((t) => t.id === Number(e.id)) || (byTitle.length === 1 ? byTitle[0] : undefined)
      || (!norm(e.title) ? tests.find((t) => t.id === Number(e.id)) : undefined);
    if (!test) { warnings.push(`"${e.title || e.id}": no test with this name, skipped.`); continue; }

    const seen = new Map<number, string>();
    for (const [rawCode, spec] of Object.entries(e.map || {})) {
      const code = rawCode.trim().toUpperCase();
      const ch = getChapter(code);
      if (!ch) { warnings.push(`${test.title}: unknown chapter code "${rawCode}".`); continue; }
      if (PAPERS[ch.paper].exam !== examOf(test.series_id)) { warnings.push(`${test.title}: "${code}" is not a ${examOf(test.series_id).toUpperCase()} chapter, skipped.`); continue; }
      for (const part of String(Array.isArray(spec) ? spec.join(',') : spec).split(',')) {
        if (!part.trim()) continue;
        const m = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(part);
        const from = m ? Number(m[1]) : 0;
        const to = m ? Number(m[2] || m[1]) : 0;
        if (!m || from < 1 || to < from || to > test.questions.length) {
          warnings.push(`${test.title}: "${part.trim()}" in ${code} is outside 1-${test.questions.length}, skipped.`);
          continue;
        }
        for (let n = from; n <= to; n++) {
          if (seen.has(n) && seen.get(n) !== code) warnings.push(`${test.title}: question ${n} listed twice (${seen.get(n)}, ${code}).`);
          seen.set(n, code);
        }
      }
    }
    seen.forEach((code, n) => { test.questions[n - 1] = { ...test.questions[n - 1], chapter: code }; });
    if (seen.size) changed.add(test.id);
    tagged += seen.size;
    const untagged = test.questions.filter((q) => !q.chapter).length;
    if (untagged) warnings.push(`${test.title}: ${untagged} question(s) still have no chapter.`);
  }
  return { changed, tagged, warnings };
}

/**
 * Lays tagged questions out into sets of SET_SIZE per series and chapter.
 * Questions already in a set keep their place and new ones are added at the end,
 * so students' saved answers stay matched. `reset` marks sets where that was not possible.
 */
export function planSets(sources: SourceTest[], existing: SetRow[]) {
  const pool = new Map<string, Map<string, any>>(); // series|code -> question key -> question
  for (const t of [...sources].sort((a, b) => a.id - b.id)) {
    t.questions.forEach((q, i) => {
      if (!q.chapter || !getChapter(q.chapter) || PAPERS[getChapter(q.chapter)!.paper].exam !== examOf(t.series_id)) return;
      const k = `${t.series_id}|${q.chapter}`;
      if (!pool.has(k)) pool.set(k, new Map());
      // The same question in two papers appears once.
      const key = norm(q.q) + '|' + (q.options || []).map(norm).join('|') + '|' + (q.image || '');
      const unique = /figurebasedquestion/.test(norm(q.q)) && !q.image ? `${t.id}:${i}` : key;
      if (!pool.get(k)!.has(unique)) pool.get(k)!.set(unique, { ...q, src: `${t.id}:${i}` });
    });
  }

  const groups = new Set(Array.from(pool.keys()));
  for (const r of existing) {
    const p = parseSetTitle(r.title, examOf(r.series_id));
    if (p) groups.add(`${r.series_id}|${p.chapter.code}`);
  }

  const plan: { id: number | null; series_id: string; chapter: Chapter; title: string; questions: any[]; reset: boolean }[] = [];
  const remove: number[] = [];
  for (const g of Array.from(groups)) {
    const [series_id, code] = g.split('|');
    const chapter = CHAPTERS.find((c) => c.code === code)!;
    const rows = existing
      .filter((r) => r.series_id === series_id && parseSetTitle(r.title, examOf(series_id))?.chapter.code === code)
      .sort((a, b) => parseSetTitle(a.title, examOf(series_id))!.set - parseSetTitle(b.title, examOf(series_id))!.set);
    const fresh = new Map(Array.from(pool.get(g)?.values() || []).map((q) => [q.src as string, q]));
    const ordered: any[] = [];
    for (const old of rows.flatMap((r) => r.questions)) {
      const q = fresh.get(old.src);
      if (q) { ordered.push(q); fresh.delete(old.src); }
    }
    ordered.push(...Array.from(fresh.values()));

    const count = Math.ceil(ordered.length / SET_SIZE);
    for (let n = 1; n <= count; n++) {
      const title = setTitle(chapter, n);
      const row = rows.find((r) => r.title === title);
      const questions = ordered.slice((n - 1) * SET_SIZE, n * SET_SIZE);
      const reset = Boolean(row && row.questions.some((q, i) => questions[i]?.src !== q.src));
      plan.push({ id: row?.id ?? null, series_id, chapter, title, questions, reset });
    }
    rows.filter((r) => parseSetTitle(r.title, examOf(series_id))!.set > count).forEach((r) => remove.push(r.id));
  }
  return { plan, remove };
}
