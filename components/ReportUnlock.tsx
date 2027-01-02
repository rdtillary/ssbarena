'use client';

import Link from 'next/link';
import { useBrand } from '@/components/institute/BrandProvider';
import { PASS_MONTHS, PASS_PRICE_INR, PRO_PRICE_INR } from '@/lib/pricing';

/** Under a part-shown AI report (the first test): what the rest holds, and the two ways to open it. */
export function ReportUnlock({ locked }: { locked: number }) {
  const { ready, brand } = useBrand();
  if (!ready || brand) return null; // coaching students never see prices
  return (
    <div className="sr-sheet sr-card">
      <p className="sr-sub" style={{ marginTop: 0, fontSize: 16 }}>Open your full report</p>
      <ul className="sr-points">
        <li>Why each of the other {locked} {locked === 1 ? 'sentence' : 'sentences'} got its rating, with a stronger example</li>
        <li>What to work on first</li>
        <li>Every PPDT, TAT, WAT, SRT and OIR set, and all exam capsules, while Pro is active</li>
      </ul>
      <div className="sr-row">
        <Link href="/?buy=pro" className="sr-btn">Pro, ₹{PRO_PRICE_INR} a month</Link>
      </div>
      <p className="sr-lead" style={{ fontSize: 12 }}>
        Monthly autopay, cancel any time. Or <Link href="/?buy=pass" style={{ color: '#fbbf24', textDecoration: 'underline', fontWeight: 800 }}>{PASS_MONTHS} months for ₹{PASS_PRICE_INR}</Link>,
        paid once with no autopay. This report stays in your Vault.
      </p>
    </div>
  );
}
