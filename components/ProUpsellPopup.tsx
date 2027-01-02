'use client';

import { useBrand } from '@/components/institute/BrandProvider';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { LIFETIME_PRICE_INR, PASS_MONTHS, PASS_PRICE_INR, PRO_PRICE_INR, type ProPlan } from '@/lib/pricing';
import { useGift } from '@/components/shop/useGift';
import { ProCheckoutModal } from '@/components/ProCheckoutModal';
import { AuthModal } from '@/components/AuthModal';

/**
 * Go Pro popup for non-Pro users. A finished test only sets a flag (ProUpsellMarker);
 * the popup (ProUpsellPopup, mounted once in the layout) appears when the user leaves the
 * test/result screens, e.g. goes Home or Back. Pro users never see it.
 */
const FLAG = 'ssb_pro_popup';
const TEST_PATHS = ['/oir', '/ppdt', '/wat', '/srt', '/tat', '/lecturette', '/interview', '/csss', '/opam', '/custom'];

/** Render inside a test page; `done` = true once the test is finished. */
export function ProUpsellMarker({ done }: { done: boolean }) {
  useEffect(() => {
    if (!done) return;
    try { sessionStorage.setItem(FLAG, '1'); } catch {}
  }, [done]);
  return null;
}

function UpsellPopup({ show }: { show: boolean }) {
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<any>(null);
  const { membership: { institute } } = useBrand();
  const giftLeft = useGift()?.left || 0;
  const [isPro, setIsPro] = useState<boolean | null>(null);
  const [proUntil, setProUntil] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [plan, setPlan] = useState<ProPlan>('monthly');

  const load = async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      setUser(auth.user || null);
      if (!auth.user) return setIsPro(false);
      const { data: p } = await supabase
        .from('profiles')
        .select('is_pro, pro_expires_at')
        .eq('id', auth.user.id)
        .maybeSingle();
      setProUntil(p?.pro_expires_at || null);
      setIsPro(Boolean(p?.is_pro && (!p.pro_expires_at || new Date(p.pro_expires_at) > new Date())));
    } catch {
      setIsPro(false);
    }
  };

  useEffect(() => {
    if (show) load();
  }, [show]);

  // Fresh popup for every new attempt.
  useEffect(() => {
    if (!show) setDismissed(false);
  }, [show]);

  // Coaching students are never shown prices.
  if (!show || isPro === null || institute) return null;

  return (
    <>
      {!isPro && !dismissed && !checkoutOpen && !authOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 relative shadow-2xl text-center">
            <button
              onClick={() => setDismissed(true)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white p-1"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" /> GO PRO
            </div>
            <h2 className="text-xl font-black text-white">Good work. Keep the momentum going.</h2>
            <p className="text-slate-400 text-sm mt-2">
              Unlock every PPDT, OIR, TAT, WAT, SRT and Lecturette set, with OLQ reports on your answers.
            </p>
            <button
              onClick={() => {
                setPlan('monthly');
                setCheckoutOpen(true);
              }}
              className="mt-5 w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition"
            >
              SSB Pack ₹{PRO_PRICE_INR}/month
            </button>
            <button
              onClick={() => {
                setPlan('pass');
                setCheckoutOpen(true);
              }}
              className="mt-2 w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-white font-bold text-sm transition"
            >
              {PASS_MONTHS} months for ₹{PASS_PRICE_INR}
              <span className="block text-xs font-medium text-slate-400">Pay once, no autopay</span>
            </button>
            <button
              onClick={() => {
                setPlan('lifetime');
                setCheckoutOpen(true);
              }}
              className="mt-2 w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition"
            >
              Everything, forever: ₹{LIFETIME_PRICE_INR} once
              <span className="block text-xs font-medium text-slate-400">Includes every exam capsule{giftLeft > 0 ? ' + a free T-shirt' : ''}</span>
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="mt-2 text-xs text-slate-500 hover:text-slate-300 py-2"
            >
              Maybe later
            </button>
          </div>
        </div>
      )}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={load} />
      <ProCheckoutModal
        open={checkoutOpen}
        onClose={() => {
          setCheckoutOpen(false);
          setDismissed(true);
        }}
        userEmail={user?.email}
        isPro={Boolean(isPro)}
        proUntil={proUntil}
        onSuccess={load}
        onRequireAuth={() => setAuthOpen(true)}
        initialPlan={plan}
      />
    </>
  );
}

/** Mount once in the root layout. */
export function ProUpsellPopup() {
  const pathname = usePathname() || '/';
  const [show, setShow] = useState(false);

  useEffect(() => {
    const inTest = TEST_PATHS.some((t) => pathname === t || pathname.startsWith(t + '/'));
    if (inTest) return;
    try {
      if (sessionStorage.getItem(FLAG)) {
        sessionStorage.removeItem(FLAG);
        setShow(true);
      }
    } catch {}
  }, [pathname]);

  return <UpsellPopup show={show} />;
}
