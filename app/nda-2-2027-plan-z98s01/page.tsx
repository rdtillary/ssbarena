import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Check, Download, Lock } from 'lucide-react';
import {
  NDA2_GUIDE_COOKIE,
  NDA2_GUIDE_PRICE_INR,
  readGuideCss,
  readGuideHtml,
  readGuideToken,
  currentSiteUser,
  guidePaymentForUser,
  guideToken,
  linkGuideToUser,
} from '@/lib/nda2-guide';
import { BuyGuideButton, CleanUrl, RestoreGuide } from '@/components/nda2-guide/BuyGuide';
import { GuideChat } from '@/components/nda2-guide/GuideChat';
import { SignInToOpen } from '@/components/nda2-guide/SignInToOpen';

// The ₹19 NDA 2 2027 guide (unlisted: see lib/nda2-guide-path.ts). The guide's text is read on
// the server only after a valid purchase token, so it never ships to people who haven't paid.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'NDA 2 2027: 280-Day Plan for Class 11 Students | SSB Arena',
  description: 'Calendar plan around your Class 11 exams, chapter-wise analysis of 1,620 NDA questions, daily timetables and strategy. PDF + web. ₹19.',
  robots: { index: false, follow: false },
  openGraph: {
    title: 'NDA 2 2027: the 280-Day Plan for Class 11 students',
    description: 'Calendar plan till 19 Sep 2027, chapter-wise analysis of 1,620 NDA questions, PDF + web. Just ₹19.',
    images: ['/guides/nda2/cover.jpg'],
  },
};

export default async function Nda2GuidePage({ searchParams }: { searchParams: { k?: string } }) {
  const fromLink = readGuideToken(searchParams.k);
  const fromCookie = readGuideToken(cookies().get(NDA2_GUIDE_COOKIE)?.value);
  const user = await currentSiteUser();
  const paymentId = fromLink || fromCookie;
  if (paymentId) {
    // A paid buyer signs in first, so the plan is saved to their account. Admin gift links open as they are.
    if (paymentId.startsWith('pay_') && !user) return <SignInToOpen paymentId={paymentId} />;
    if (user) await linkGuideToUser(paymentId, user.id);
    const token = fromLink ? searchParams.k! : cookies().get(NDA2_GUIDE_COOKIE)?.value || '';
    return <Guide paymentId={paymentId} token={fromLink ? token : null} chatToken={token} keepLink={!fromCookie} />;
  }
  // Signed in on any device: a purchase linked to the account opens the guide.
  const owned = user ? await guidePaymentForUser(user) : null;
  if (owned) {
    const token = guideToken(owned);
    return <Guide paymentId={owned} token={token} chatToken={token} keepLink />;
  }
  return <SalesPage />;
}

function Guide({ paymentId, token, chatToken, keepLink }: { paymentId: string; token: string | null; chatToken: string; keepLink: boolean }) {
  const pdfHref = `/api/nda2-guide/pdf${token ? `?k=${encodeURIComponent(token)}` : ''}`;
  return (
    <main className="px-3 py-6 sm:px-6">
      <style dangerouslySetInnerHTML={{ __html: readGuideCss() }} />
      {/* Without the cookie (blocked or another browser) the ?k= link is what keeps the guide open. */}
      {!keepLink && <CleanUrl />}
      <GuideChat token={chatToken} />
      <div className="g2-noprint mx-auto mb-6 flex max-w-[860px] flex-col items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <b className="text-amber-300">Unlocked. Welcome aboard, future officer.</b>
            <br />
            {paymentId.startsWith('cap_') ? (
              <>Included free with your NDA capsule. Sign in to SSB Arena on any device to open it.</>
            ) : (
              <>Payment ID <code className="text-white">{paymentId}</code>. Your plan is saved to your SSB Arena account: sign in on any device to open it.</>
            )}
            <br />
            Doubts about the plan? Tap <b>Ask the mentor</b> at the bottom right.
          </div>
          <a
            href={pdfHref}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 font-black text-slate-950 hover:bg-amber-400"
          >
            <Download size={18} /> Download PDF
          </a>
        </div>
      <div className="g2">
        <div className="g2-wm" />
        <div className="g2-wm-corner">SSB ARENA · {paymentId}</div>
        <div dangerouslySetInnerHTML={{ __html: readGuideHtml() }} />
      </div>
    </main>
  );
}

const INSIDE = [
  'A 40-week calendar plan from today to 19 September 2027',
  'Built around your Class 11 annual exams, with dates for every major board',
  'Chapter-wise analysis of 1,620 real NDA questions from the 6 latest papers',
  'The “Class 12 trap”: ~24 questions a paper your school teaches after the exam',
  'Daily timetables for school days, exam season and summer vacation',
  'Score targets, when to guess (negative-marking maths) and an in-hall time plan',
  'Form, documents and medical self-check, 12 costly mistakes, last-30-days plan',
  'Printable trackers: chapter checklist and mock log',
  'Chat with the SSB Arena mentor about your plan, right inside the guide',
];

function SalesPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-slate-100">
      <div className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="mb-3 inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-black uppercase tracking-widest text-amber-400">
            For Class 11 students · NDA 2 2027
          </p>
          <h1 className="text-4xl font-black leading-tight text-white sm:text-5xl">
            Your first NDA attempt, <span className="text-amber-400">planned day by day.</span>
          </h1>
          <p className="mt-4 text-lg text-slate-300">
            280 days to 19 September 2027. One plan that fits around your Class 11 annual exams and Class 12 school
            year, so you never choose between school marks and NDA.
          </p>
          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            {[
              ['1,620', 'NDA questions analysed'],
              ['40', 'weekly targets'],
              ['28', 'page PDF + web'],
            ].map(([n, t]) => (
              <div key={t} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-2xl font-black text-amber-400">{n}</div>
                <div className="text-xs text-slate-400">{t}</div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-3xl border border-amber-500/40 bg-gradient-to-br from-slate-900 to-slate-950 p-5">
            <div className="mb-3 flex items-end gap-3">
              <span className="text-5xl font-black text-white">₹{NDA2_GUIDE_PRICE_INR}</span>
              <span className="pb-2 text-sm text-slate-400">one time · instant access · PDF + web</span>
            </div>
            <BuyGuideButton label={`Unlock the guide for ₹${NDA2_GUIDE_PRICE_INR}`} />
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
              <Lock size={14} /> Secure payment by Razorpay · UPI, cards, net banking · No sign-up needed
            </p>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/guides/nda2/cover.jpg" alt="NDA 2 2027 280-Day Plan cover" className="w-full rounded-2xl shadow-2xl shadow-amber-500/10 ring-1 ring-slate-700" />
        </div>
      </div>

      <section className="mt-14">
        <h2 className="text-2xl font-black text-white">What’s inside</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {INSIDE.map((t) => (
            <li key={t} className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-slate-200">
              <Check className="mt-0.5 shrink-0 text-amber-400" size={20} />
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-black text-white">A peek at the pages</h2>
        <p className="mt-1 text-slate-400">Blurred until you unlock.</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            ['calendar', 'The 2027 calendar plan'],
            ['weeks', 'Week-by-week targets'],
            ['maths', 'Chapter-wise Maths analysis'],
          ].map(([f, t]) => (
            <figure key={f} className="relative overflow-hidden rounded-xl ring-1 ring-slate-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/guides/nda2/${f}.jpg`} alt={t} className="w-full" />
              <figcaption className="absolute inset-x-0 bottom-0 bg-slate-950/85 p-2 text-center text-[11px] font-bold text-amber-300 sm:text-sm">
                <Lock size={12} className="mr-1 inline" /> {t}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mt-14 rounded-3xl border border-red-500/30 bg-red-500/5 p-6">
        <h2 className="text-xl font-black text-white">Why Class 11 students fail their first NDA</h2>
        <p className="mt-2 text-slate-300">
          NDA Maths covers Class 11 and 12. Integration, differential equations, vectors and 3D are taught in most
          schools after September of Class 12, after the exam. In the last six papers that was about 24 questions
          (60 marks) every time. This guide shows you exactly when to cover them yourself, without hurting your
          school exams.
        </p>
      </section>

      <section className="mx-auto mt-14 max-w-md text-center">
        <h2 className="text-2xl font-black text-white">Less than a cutting chai and samosa.</h2>
        <p className="mt-2 text-slate-400">One plan for the next 280 days. Open it on the web, download the PDF, print the calendar.</p>
        <div className="mt-5">
          <BuyGuideButton label={`Get my plan · ₹${NDA2_GUIDE_PRICE_INR}`} />
        </div>
        <div className="mt-6">
          <RestoreGuide />
          <p className="mt-3 text-xs text-slate-500">
            Already bought, or have an NDA 1 or NDA 2 2027 capsule (the plan comes free with it)? Sign in to SSB Arena with the account you used, or with the same email or mobile number you paid with. Your plan opens here and on your home page.
          </p>
        </div>
      </section>
    </main>
  );
}
