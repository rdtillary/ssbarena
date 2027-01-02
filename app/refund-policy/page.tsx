import { GovDisclaimer } from '@/components/GovDisclaimer';
import { SHOP_LIVE } from '@/lib/shop';
import { LIFETIME_PRICE_INR, PASS_MONTHS, PASS_PRICE_INR, PRO_PERIOD_DAYS, PRO_PRICE_INR } from '@/lib/pricing';

export default function RefundPolicyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-300">
      <h1 className="text-2xl font-black text-white">Cancellation &amp; Refund Policy</h1>
      <p>
        The ₹{PRO_PRICE_INR} monthly Pro subscription unlocks instant digital access to practice
        scenarios and assessments, so payments are generally non-refundable once activated.
      </p>
      <p>
        You can cancel autopay at any time from the Pro screen on the website. Cancelling stops
        future charges; you keep access until the end of the month you have already paid for. To
        avoid the next charge, cancel before your renewal date.
      </p>
      <p>
        The ₹{PASS_PRICE_INR} {PASS_MONTHS}-month pass is a one-time payment for{' '}
        {PASS_MONTHS * PRO_PERIOD_DAYS} days of Pro. It never renews, so there is nothing to cancel, and
        it is generally non-refundable once activated.
      </p>
      <p>
        The ₹{LIFETIME_PRICE_INR} Lifetime Pass is a one-time payment and is generally
        non-refundable once activated.
      </p>
      <p>
        If you experience a duplicate payment or a technical failure where your Pro Pass did not
        activate within 24 hours, email us with your Razorpay Payment ID within 48 hours for a
        full refund to your original payment method within 5–7 business days.
      </p>
      {SHOP_LIVE && <section id="tshirts" className="scroll-mt-20 space-y-4 border-t border-slate-800 pt-6">
        <h2 className="text-lg font-black text-white">T-shirts from the shop</h2>
        <p>
          Every T-shirt is printed after you order it, and usually reaches you 5 to 7 days after the order. Some remote areas served by India Post can take up to 15 working days.
        </p>
        <p>
          If your T-shirt arrives damaged, misprinted, or is not the design or size you ordered, tell us within 5 days of
          delivery from your order page in the shop. Keep the packaging and send photos; a video of opening the parcel
          helps us settle it faster. We will send a free replacement, or refund you in full if we cannot replace it.
        </p>
        <p>
          Because each shirt is made for you, we cannot take back a shirt because the size you chose does not fit or you
          changed your mind. Please check the size chart before you pay.
        </p>
        <p>
          The free T-shirt offer is for the next 10 people who buy the ₹{LIFETIME_PRICE_INR} Lifetime Pass from 26 December
          2026, one per person, with free delivery. It cannot be exchanged for money.
        </p>
        <p>
          To cancel, write to us from your order page before printing starts and we will refund you in full. If a parcel is
          lost by the courier, we will send another or refund you in full. Refunds go to your original payment method
          within 5 to 7 working days.
        </p>
      </section>}
          <GovDisclaimer className="pt-4 border-t border-slate-800" />
</main>
  );
}
