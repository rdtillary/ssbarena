'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { SignUpScreen } from './SignUpScreen';
import { OnboardingQuiz } from './OnboardingQuiz';
import { firstTestPath } from '@/lib/first-test';
import { rememberAccount } from '@/lib/auth-form';
import { SEO_PATHS } from '@/lib/seo-pages';
import { NDA2_GUIDE_PATH } from '@/lib/nda2-guide-path';
import './onboarding.css';
import { useBrand } from '@/components/institute/BrandProvider';

// Legal and contact pages stay public (payment providers need to be able to read them).
// /start is the Instagram link-in-bio page: people see what they get before signing up.
// /nda-2027 and /cds-2027 are the pages the reels' DMs open: that exam's capsules, visible before sign-up.
// /shop (T-shirts) is open to everyone, including paying and order tracking.
// The free SEO pages (daily WAT/SRT/OIR, NDA/CDS info) are public so search engines can index them.
const PUBLIC_PATHS = ['/privacy', '/terms', '/refund-policy', '/contact', '/start', '/pricing', '/apply', '/collaborate', '/nda-2027', '/cds-2027', NDA2_GUIDE_PATH, ...SEO_PATHS];

// A capsule can be looked at before sign-up. Its tests (/exams/test/…) and paying need an account.
const CAPSULE_PATH = /^\/exams\/(nda|cds|afcat)-[^/]+$/;

/** Login is compulsory: sign up -> quiz (once per account) -> website. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { brandName, brand, ready: brandReady } = useBrand();
  const [opening, setOpening] = useState(false); // on the way from the quiz to the first test
  const [userId, setUserId] = useState<string | null | undefined>(undefined); // undefined = still checking
  const [quizFor, setQuizFor] = useState<{ userId: string; needed: boolean } | null>(null);

  useEffect(() => {
    const supabase = createClient();
    // Fires once with the stored session, then on every sign in / sign out.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) rememberAccount();
      setUserId(session?.user?.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (pathname !== '/') setOpening(false);
  }, [pathname]);

  useEffect(() => {
    if (!userId) {
      setQuizFor(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await createClient()
        .from('onboarding_responses')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();
      // If the check itself fails, never lock a signed-in user out.
      if (error) console.error('Quiz check failed', error);
      if (!cancelled) setQuizFor({ userId, needed: !error && !data });
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/academy/') || pathname.startsWith('/packs/') || pathname === '/shop' || pathname.startsWith('/shop/') || CAPSULE_PATH.test(pathname)) return <>{children}</>;

  // A new account goes straight to one short free test, unless it came for something specific
  // (a checkout or tab link, or a page other than home) or belongs to a coaching institute.
  const quizDone = async (a: { who: string; entry: string }) => {
    let wants = pathname !== '/' || /[?&](buy|tab|pay)=/.test(window.location.search);
    try {
      wants ||= Boolean(sessionStorage.getItem('ssb_buy'));
    } catch {}
    if (!wants && brandReady && !brand) {
      setOpening(true);
      setQuizFor({ userId: userId!, needed: false });
      router.replace(await firstTestPath(a));
      return;
    }
    setQuizFor({ userId: userId!, needed: false });
  };

  if (userId === null) return <SignUpScreen />;
  if (!userId || quizFor?.userId !== userId || (opening && pathname === '/')) {
    return (
      <main className="ob">
        <p className="ob-sub" role="status">Loading {brandName}…</p>
      </main>
    );
  }
  if (quizFor.needed) {
    return <OnboardingQuiz userId={userId} onDone={quizDone} />;
  }
  return <>{children}</>;
}
