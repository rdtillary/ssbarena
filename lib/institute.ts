// Shared (browser + server) rules for the coaching institute portal.
export const INSTITUTE_PRICE_INR = 99; // per student, per batch
export const BATCH_PRESETS = [14, 30, 60, 90];
export const MIN_BATCH_DAYS = 7; // Razorpay autopay cannot repeat faster than this
export const MAX_BATCH_DAYS = 180;
export const MAX_APPLY_STUDENTS = 200;

export interface Branding {
  name: string;
  slug: string;
  logoUrl: string | null;
  primary: string;
  secondary: string;
}

export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function batchStatus(b: { is_live: boolean; start_date: string; end_date: string }) {
  if (!b.is_live) return 'unpaid';
  const today = todayIST();
  if (today < b.start_date) return 'upcoming';
  return today > b.end_date ? 'expired' : 'active';
}

export const expiredMessage = (name: string) =>
  `Your batch access for ${name} has ended. Please contact your academy coordinator to renew for the next batch.`;

/** "Name" or "Name, email or mobile", one student per line (pasted text or CSV). */
export function parseStudents(text: string) {
  const out: { name: string; email: string | null; phone: string | null }[] = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, '')).filter(Boolean);
    if (!cells.length || /^(name|student name|email|phone|mobile)$/i.test(cells[0])) continue;
    const email = cells.find((c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c))?.toLowerCase() || null;
    let phone: string | null = null;
    for (const c of cells) {
      if (!/^\+?[\d\s()-]+$/.test(c)) continue;
      let digits = c.replace(/\D/g, '');
      if (/^(91|0)[6-9]\d{9}$/.test(digits)) digits = digits.slice(-10);
      if (digits.length >= 9 && digits.length <= 15) phone = digits;
    }
    const name = cells.find((c) => c.toLowerCase() !== email && c.replace(/\D/g, '').length < 9) || email || phone;
    if (name) out.push({ name: name.slice(0, 80), email, phone });
  }
  return out;
}

export function csv(rows: (string | number)[][]) {
  // A leading =,+,-,@ would run as a formula in Excel.
  const cell = (v: string | number) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  return rows.map((r) => r.map(cell).join(',')).join('\n');
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
