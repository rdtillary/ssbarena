// 20 full OIR mock tests (verbal + figure questions). The questions live in
// public/oir/mock/tNN.json with their figures (SVG) beside them, so no database rows are needed.
// They are built by the generator kept in the project files (oir-mock/tools/build.py).
import index from '@/public/oir/mock/index.json';

export interface OirMockTest {
  id: number; // 1001..1020, used as scenario_id when an attempt is saved
  slug: string; // m1..m20, the /oir/[id] route
  title: string;
  is_free: boolean;
}

export const OIR_MOCK_TESTS: OirMockTest[] = index as OirMockTest[];

export function mockBySlug(slug: string): OirMockTest | undefined {
  return OIR_MOCK_TESTS.find((t) => t.slug === slug);
}

export function mockJsonUrl(t: OirMockTest): string {
  return `/oir/mock/t${String(t.id - 1000).padStart(2, '0')}.json`;
}
