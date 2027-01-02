import { GovDisclaimer } from '@/components/GovDisclaimer';
import { LIFETIME_PRICE_INR, PASS_MONTHS, PASS_PRICE_INR, PRO_PERIOD_DAYS, PRO_PRICE_INR } from '@/lib/pricing';

export default function TermsPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-300">
      <h1 className="text-2xl font-black text-white">Terms &amp; Conditions</h1>
      <p>
        SSB Arena is an independent digital self-practice simulator for SSB preparation
        and is not affiliated with UPSC, the Ministry of Defence, or the Indian Armed Forces.
      </p>
      <p>
        The Pro subscription costs ₹{PRO_PRICE_INR} per month. By subscribing you authorise
        Razorpay to charge ₹{PRO_PRICE_INR} to your UPI AutoPay mandate or card every month until
        you cancel. It grants personal, non-transferable digital access for each paid month. You
        can cancel at any time from the Pro screen; access continues until the end of the paid
        month. Sharing accounts or scraping test content is prohibited.
      </p>
      <p>
        The {PASS_MONTHS}-month pass is a one-time payment of ₹{PASS_PRICE_INR} for{' '}
        {PASS_MONTHS * PRO_PERIOD_DAYS} days of personal, non-transferable Pro access. It does not
        renew and there is no autopay. If you buy it while monthly autopay is on, we stop that autopay
        and add the pass after the time you have already paid for.
      </p>
      <p>
        The Lifetime Pass is a one-time payment of ₹{LIFETIME_PRICE_INR}. It grants personal,
        non-transferable access with no expiry for as long as SSB Arena operates, and a personal
        mentor who is a recommended candidate until you become an officer. The mentor is assigned
        after purchase and may be replaced if unavailable. Mentoring is guidance only; selection is
        not guaranteed.
      </p>
      <GovDisclaimer className="pt-4 border-t border-slate-800" />
    </main>
  );
}
