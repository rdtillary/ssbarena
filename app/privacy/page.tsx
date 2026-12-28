import { GovDisclaimer } from '@/components/GovDisclaimer';
import Link from 'next/link';
import { SHOP_LIVE } from '@/lib/shop';

export const metadata = { title: 'Privacy Policy — SSB Arena' };

const h2 = 'text-base font-black text-white pt-4';

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-3 text-sm text-slate-300 leading-relaxed">
      <h1 className="text-2xl font-black text-white">Privacy Policy</h1>
      <p className="text-slate-400">Last updated: 26 December 2026</p>
      <p>
        This policy explains what SSB Arena (&quot;we&quot;, &quot;us&quot;) collects when you use our website
        ssbarena.onrender.com and the SSB Arena Android app, why, and the choices you have. SSB Arena is an
        independent practice platform. It is not affiliated with the Indian Armed Forces, the Services
        Selection Boards or any government body.
      </p>

      <h2 className={h2}>What we collect</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li><b>Account details:</b> your email address or phone number, name, and password (stored encrypted by our login provider), or your Google account email and name if you sign in with Google.</li>
        <li><b>Onboarding answers:</b> whether you are an aspirant or a recommended candidate, your target entry, and optionally your SSB centre and date.</li>
        <li><b>Practice content:</b> test answers and scores, written stories and responses, and the voice recordings and transcripts you choose to make in PPDT, Lecturette and other drills.</li>
        <li><b>Payments:</b> records of Pro passes, autopay subscriptions and orders. Card, UPI and bank details are entered with Razorpay and are never seen or stored by us.</li>
        {SHOP_LIVE && <li><b>T-shirt orders:</b> the name, mobile number, email and delivery address you give at checkout, and what you ordered.</li>}
        <li><b>Usage:</b> a random device ID, pages visited, app opens and the days you practise, used for streaks and to understand usage. We do not use advertising IDs and show no ads.</li>
        <li><b>AI mock interview:</b> the PIQ details you fill in (such as education, family background, hobbies and sports) and your typed or spoken interview answers, used to ask you questions and write your interview report.</li>
        <li><b>Community profile:</b> your name, chosen avatar, points, streak and badges.</li>
        <li><b>Referrals and messages:</b> referral codes and earnings, and messages you send to or receive from mentors.</li>
      </ul>

      <h2 className={h2}>How we use it</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>To run your account, save your progress, and show your results, streaks and recordings.</li>
        <li>To assess your answers and recordings and generate feedback and OLQ reports.</li>
        <li>To activate Pro access, process payments and refunds, and prevent fraud.</li>
        <li>To answer support requests and improve SSB Arena.</li>
      </ul>
      <p>We do not sell your personal data.</p>

      <h2 className={h2}>Who we share it with</h2>
      <p>Only with service providers that help us run SSB Arena, and only what they need:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li><b>Supabase</b> for login, database and file storage.</li>
        <li><b>Render</b> for hosting.</li>
        <li><b>Razorpay</b> for payments.</li>
        {SHOP_LIVE && <li><b>Qikink</b> and its couriers to print and deliver T-shirt orders. They receive your name, address, mobile number and email.</li>}
        <li><b>AI providers</b> (Google Gemini, OpenAI, Groq and Anthropic) to transcribe and assess your answers and recordings. They process this content to return feedback to us.</li>
      </ul>
      <p>
        Other SSB Arena users can see your community profile (your name, or a masked version of your phone number or
        email if you have not set a name, plus your avatar, points, streak and badges) on the Community page and the
        live activity feed. We never show your email address, phone number or test answers there. To hide yourself,
        switch on &quot;Hide me&quot; on your profile.
      </p>
      <p>We may also disclose data if the law requires it.</p>

      <h2 className={h2}>Security and storage</h2>
      <p>
        Data is sent over encrypted HTTPS connections and stored with access controls. We keep your data while
        your account exists. When you delete your account, we delete it, except payment records that the law
        requires us or Razorpay to keep.
      </p>

      <h2 className={h2}>Your choices</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>The microphone is used only when you start a voice drill, and only with your permission.</li>
        <li>You can ask us for a copy of your data or to correct it by writing to us.</li>
        <li>
          You can delete your account and data at any time on the{' '}
          <Link href="/delete-account" className="text-amber-400 underline">Delete account</Link> page (also linked from
          your profile).
        </li>
      </ul>

      <h2 className={h2}>Children</h2>
      <p>SSB Arena is meant for defence aspirants aged 16 and above. We do not knowingly collect data from children under 13.</p>

      <h2 className={h2}>Changes and contact</h2>
      <p>
        We will post any changes on this page. Questions or requests: <b>support@ssbarena.in</b> or the{' '}
        <Link href="/contact" className="text-amber-400 underline">contact page</Link>.
      </p>
      <GovDisclaimer className="pt-4 border-t border-slate-800" />
    </main>
  );
}
