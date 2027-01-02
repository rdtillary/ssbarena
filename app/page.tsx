'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Lock,
  Mic,
  Timer,
  Shield,
  GraduationCap,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  UserRound,
  Package,
  Shirt,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { shufflePreviews } from '@/lib/ppdt-preview';
import { DEFAULT_PPDT_SCENARIOS, DEFAULT_OIR_SETS } from '@/lib/seed-data';
import { OIR_MOCK_TESTS } from '@/lib/oir-mock';
import { PRO_PRICE_INR, type ProPlan } from '@/lib/pricing';
import { getCentre } from '@/lib/ssb-centres';
import { PPDTScenario, RecommendedCandidate, UserAttempt } from '@/lib/types';
import { Logo } from '@/components/Logo';
import { useBrand } from '@/components/institute/BrandProvider';
import { ApplyButton } from '@/components/institute/ApplyButton';
import { AuthModal } from '@/components/AuthModal';
import { ProCheckoutModal } from '@/components/ProCheckoutModal';
import { Carousel } from '@/components/Carousel';
import { RecommendedSlide } from '@/components/RecommendedSlide';
import { ReportingTimer } from '@/components/ReportingTimer';
import { FeatureGrid } from '@/components/FeatureGrid';
import { ContactCadetButton } from '@/components/ContactCadetButton';
import { Testimonials } from '@/components/Testimonials';
import { VideoSection } from '@/components/VideoSection';
import { WatSection } from '@/components/WatSection';
import { TatSection } from '@/components/TatSection';
import { SrtSection } from '@/components/SrtSection';
import { ExamSection } from '@/components/ExamCards';
import { PlansSection } from '@/components/home/PlansSection';
import { FreePlanBar } from '@/components/home/FreePlanBar';
import { LockedPreview } from '@/components/home/LockedPreview';
import { HomeUpsellNudge } from '@/components/home/HomeUpsellNudge';
import { StudentCounter } from '@/components/home/StudentCounter';
import { LiveFeed } from '@/components/home/LiveFeed';
import { InviteWelcome, ReferFriendCard } from '@/components/ReferFriendCard';
import { MyGuideCard } from '@/components/nda2-guide/MyGuideCard';
import { ChestHero } from '@/components/chest/ChestHero';
import { MiniPacksSection } from '@/components/MiniPacks';
import { CurrentAffairsButton } from '@/components/home/CurrentAffairsButton';
import { GiftCard } from '@/components/home/GiftCard';
import { StoreBanner } from '@/components/home/StoreBanner';
import { FreeTeeBanner } from '@/components/home/FreeTeeBanner';
import { SHOP_LIVE } from '@/lib/shop';
import { mediaUrl } from '@/lib/media';

type Tab = 'home' | 'exam' | 'ssb' | 'packs';
type Drill = 'ppdt' | 'tat' | 'wat' | 'srt' | 'oir' | 'vault';

const TABS = [
  { id: 'home', label: 'Home', icon: Shield },
  { id: 'exam', label: 'Exam', icon: GraduationCap },
  { id: 'ssb', label: 'SSB', icon: Mic },
  { id: 'packs', label: 'Mini Packs', icon: Package },
] as const;

export default function HomePage() {
  const supabase = createClient();
  const { ready: brandReady, membership } = useBrand();
  const institute = membership.institute;
  const [activeTab, setActiveTab] = useState<Tab>('home');
  // Which drill list is open inside the SSB tab (null = the drill tiles).
  const [drill, setDrill] = useState<Drill | null>(null);
  const [scenarios, setScenarios] = useState<PPDTScenario[]>(DEFAULT_PPDT_SCENARIOS);
  const previews = useMemo(() => shufflePreviews(scenarios), [scenarios]);
  const [attempts, setAttempts] = useState<UserAttempt[]>([]);
  const [user, setUser] = useState<any>(null);
  const [isPro, setIsPro] = useState(false);
  const [proUntil, setProUntil] = useState<string | null>(null);
  const [centre, setCentre] = useState('');
  const [reportingDate, setReportingDate] = useState('');
  const [centreImages, setCentreImages] = useState<Record<string, string>>({});
  const [candidates, setCandidates] = useState<RecommendedCandidate[]>([]);
  const [dbOirSets, setDbOirSets] = useState<{ id: number; title: string; is_free: boolean }[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [proPlan, setProPlan] = useState<ProPlan>('monthly');
  // False until the profile has loaded, so Pro users never see a flash of upsell.
  const [loaded, setLoaded] = useState(false);

  const isAdmin =
    user?.email &&
    process.env.NEXT_PUBLIC_ADMIN_EMAIL &&
    user.email.toLowerCase() === process.env.NEXT_PUBLIC_ADMIN_EMAIL.toLowerCase();

  const loadData = async () => {
    try {
      await fetchData();
    } finally {
      setLoaded(true);
    }
  };

  const fetchData = async () => {
    const { data: dbScenarios } = await supabase
      .from('ppdt_scenarios')
      // Only what the cards show: the stories and cues are big and loaded on the PPDT page itself.
      .select('id, title, difficulty, is_free, image_url')
      .order('id', { ascending: true });
    if (dbScenarios && dbScenarios.length > 0) {
      setScenarios(dbScenarios as PPDTScenario[]);
    }

    const { data: oirRows } = await supabase
      .from('oir_sets')
      .select('id, title, is_free')
      .order('id', { ascending: true });
    if (oirRows) setDbOirSets(oirRows);

    const { data: centreRows } = await supabase.from('ssb_centres').select('code, image_url');
    if (centreRows) {
      const map: Record<string, string> = {};
      centreRows.forEach((r: any) => {
        if (r.image_url) map[r.code] = r.image_url;
      });
      setCentreImages(map);
    }

    const { data: candidateRows } = await supabase
      .from('recommended_candidates')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (candidateRows) setCandidates(candidateRows);

    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData?.user || null;
    setUser(currentUser);

    if (currentUser) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .single();
      if (profile) {
        const activePro =
          profile.is_pro &&
          (!profile.pro_expires_at || new Date(profile.pro_expires_at) > new Date());
        setIsPro(Boolean(activePro));
        setProUntil(profile.pro_expires_at || null);
        if (profile.target_board && getCentre(profile.target_board)) {
          setCentre(profile.target_board);
          if (profile.reporting_date) setReportingDate(profile.reporting_date);
        }
      }

      const { data: userAttempts } = await supabase
        .from('user_attempts')
        // Not the full AI result (payload): it is large and the home page needs only the SRT mode.
        .select('id, attempt_type, scenario_id, scenario_title, story_score, narration_score, total_score, max_score, transcript, audio_url, created_at, payload_mode:payload->>mode')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });
      if (userAttempts) setAttempts(userAttempts as UserAttempt[]);
    } else {
      const localVault = JSON.parse(localStorage.getItem('ssb_arena_guest_vault') || '[]');
      setAttempts(localVault);
    }
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ssb_arena_target') || 'null');
      if (saved?.centre && getCentre(saved.centre)) {
        setCentre(saved.centre);
        setReportingDate(saved.date || '');
      }
    } catch {}
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (wanted === 'exam' || wanted === 'ssb' || wanted === 'packs') setActiveTab(wanted);
    // ?buy=pro (or ?buy=pass, ?buy=lifetime) opens Pro checkout straight away, for reel DM links.
    let buy = new URLSearchParams(window.location.search).get('buy');
    try {
      buy ||= sessionStorage.getItem('ssb_buy');
      sessionStorage.removeItem('ssb_buy');
    } catch {}
    if (buy === 'pro' || buy === 'pass' || buy === 'lifetime') {
      setProPlan(buy === 'pro' ? 'monthly' : buy);
      setProOpen(true);
    }
    loadData();
  }, []);

  // PPDT pictures the user has already attempted (drives the Results / Retry buttons).
  const attemptedPpdtIds = new Set(
    attempts.filter((a) => a.attempt_type === 'PPDT').map((a) => Number(a.scenario_id))
  );

  const openCheckout = (plan: ProPlan = 'monthly') => {
    setProPlan(plan);
    setProOpen(true);
  };

  const scrollToPlans = () =>
    document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const handleSaveTarget = async (code: string, date: string) => {
    setCentre(code);
    setReportingDate(date);
    try {
      localStorage.setItem('ssb_arena_target', JSON.stringify({ centre: code, date }));
    } catch {}
    if (user) {
      await supabase
        .from('profiles')
        .update({ target_board: code, reporting_date: date })
        .eq('id', user.id);
    }
  };

  const openTab = (tab: Tab) => {
    setActiveTab(tab);
    setDrill(null);
    window.history.replaceState(null, '', tab === 'home' ? '/' : `/?tab=${tab}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDrill = (d: Drill) => {
    setActiveTab('ssb');
    setDrill(d);
    window.history.replaceState(null, '', '/?tab=ssb');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const drillGrid = (
    <FeatureGrid
      onPpdt={() => openDrill('ppdt')}
      onTat={() => openDrill('tat')}
      onSrt={() => openDrill('srt')}
      onWat={() => openDrill('wat')}
      onOir={() => openDrill('oir')}
      onVault={() => openDrill('vault')}
    />
  );

  const reporting = (
    <div className="space-y-3">
      <ReportingTimer
        centreCode={centre}
        reportingDate={reportingDate}
        imageUrl={mediaUrl(centreImages[centre])}
        onSave={handleSaveTarget}
      />
      <p className="text-[11px] text-slate-500 text-center">
        Keep a blank sheet &amp; pen ready before starting PPDT
      </p>
    </div>
  );

  const heroSlide = (
    <section className="relative isolate overflow-hidden h-full flex flex-col justify-center p-6 sm:p-8 pb-10 sm:pb-12 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800">
      <div aria-hidden className="hero-photo absolute inset-0 -z-10" />
      <div aria-hidden className="hero-shade absolute inset-0 -z-10" />
      <div aria-hidden className="hero-glow absolute inset-0 -z-10 pointer-events-none" />
      <span className="self-start px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-bold mb-3">
        NO TYPING • REAL PAPER &amp; VOICE NARRATION FLOW
      </span>
      <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
        Practice the Real SSB Under Exact Exam Timers.
      </h1>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/ppdt/1"
          className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center gap-2 transition"
        >
          <Play className="w-4 h-4 fill-current" /> Start Free PPDT #01
        </Link>
        <Link
          href="/oir/m1"
          className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center gap-2 transition"
        >
          <Timer className="w-4 h-4 text-amber-400" /> Take Free OIR Mock Test
        </Link>
      </div>
    </section>
  );

  // Recommended candidates: the first 3, one per slide.
  const featured = candidates.slice(0, 3);

  // The 20 full mock tests come first, then the older drills.
  const oirList = [
    ...OIR_MOCK_TESTS.map((t) => ({
      key: `mock-${t.id}`,
      href: `/oir/${t.slug}`,
      title: t.title,
      is_free: t.is_free,
    })),
    ...DEFAULT_OIR_SETS.map((set) => ({
      key: `default-${set.id}`,
      href: '/oir/default',
      title: set.title,
      is_free: true,
    })),
    ...dbOirSets.map((set) => ({
      key: `db-${set.id}`,
      href: `/oir/${set.id}`,
      title: set.title,
      is_free: set.is_free,
    })),
  ];

  // Free-plan progress: free PPDT pictures and OIR sets the user has tried.
  const freePpdt = scenarios.filter((s) => s.is_free);
  const freeOirTitles = new Set(oirList.filter((o) => o.is_free).map((o) => o.title));
  const triedOirTitles = new Set(
    attempts.filter((a) => a.attempt_type === 'OIR').map((a) => a.scenario_title)
  );
  const freeUsed =
    freePpdt.filter((s) => attemptedPpdtIds.has(s.id)).length +
    Array.from(freeOirTitles).filter((t) => triedOirTitles.has(t)).length;
  const freeTotal = freePpdt.length + freeOirTitles.size;
  const lockedPpdt = scenarios.filter((s) => !s.is_free);
  const lockedCount = lockedPpdt.length + oirList.filter((o) => !o.is_free).length;
  // Coaching students never see SSB Arena promotions or prices.
  const direct = brandReady && !institute;
  const showUpsell = loaded && !isPro && direct;

  // Coaching students never see prices, so they get no Mini Packs or Shop tab.
  const tabs = TABS.filter((t) => t.id !== 'packs' || !institute);
  const showShop = SHOP_LIVE && !institute;

  // Coaching students keep the hero slide; everyone else sees the recommended candidates.
  const slides = institute
    ? [heroSlide]
    : featured.length > 0
    ? featured.map((c) => <RecommendedSlide key={c.id} candidate={c} />)
    : [<RecommendedSlide key="empty" />];

  return (
    <div className="min-h-screen pb-20 lg:pb-10">
      <header className="sticky top-0 z-30 bg-[#090D16]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <Logo />

          <nav className="hidden lg:flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => openTab(tab.id)}
                className={`px-5 py-1.5 whitespace-nowrap rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                  activeTab === tab.id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {showShop && (
              <Link href="/shop" className="px-5 py-1.5 whitespace-nowrap rounded-lg text-xs font-bold uppercase tracking-wider transition text-slate-400 hover:text-white">
                Shop
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && (
              <Link
                href="/admin"
                className="px-2 sm:px-3 py-1.5 whitespace-nowrap rounded-lg bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold hover:bg-red-600/30"
              >
                Admin
              </Link>
            )}

            {isPro ? (
              <button
                type="button"
                onClick={() => openCheckout()}
                title="Manage subscription"
                className="px-2 sm:px-3 py-1.5 whitespace-nowrap rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1 hover:bg-emerald-500/25"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> PRO<span className="hidden sm:inline"> ACTIVE</span>
              </button>
            ) : institute ? null : (
              <button
                onClick={() => openCheckout()}
                className="px-2.5 sm:px-3.5 py-1.5 whitespace-nowrap rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> Go Pro
              </button>
            )}

            {user ? (
              <Link
                href="/profile"
                title="My Profile"
                aria-label="My Profile"
                className="w-9 h-9 shrink-0 rounded-full bg-slate-900 border border-amber-500/50 text-amber-400 flex items-center justify-center hover:bg-slate-800"
              >
                <UserRound className="w-4 h-4" />
              </Link>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="px-3 py-1.5 whitespace-nowrap rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:border-amber-500"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {activeTab === 'home' && (
          <>
            {!SHOP_LIVE && <CurrentAffairsButton />}
            {SHOP_LIVE && user && !institute && <GiftCard />}
            {SHOP_LIVE && !institute && <StoreBanner />}
            {SHOP_LIVE && loaded && direct && !(isPro && !proUntil) && <FreeTeeBanner onGetLifetime={() => openCheckout('lifetime')} />}
            {institute && (
              <Link href="/institute" className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
                <span className="text-sm font-black text-amber-400">Institute Study Material</span>
                <span className="text-xs text-slate-400">{membership.batchName} →</span>
              </Link>
            )}
            {direct && (
              <>
                <ChestHero onRequireAuth={() => setAuthOpen(true)} onGoPro={() => openCheckout('monthly')} />
                <div className="flex flex-col items-center justify-center gap-3 md:flex-row">
                  <StudentCounter />
                  <LiveFeed />
                </div>
              </>
            )}
            {loaded && direct && <InviteWelcome signedIn={Boolean(user)} onRequireAuth={() => setAuthOpen(true)} />}
            {showUpsell && (
              <FreePlanBar
                used={freeUsed}
                total={freeTotal}
                lockedCount={lockedCount}
                onUpgrade={scrollToPlans}
              />
            )}
            {loaded && <MyGuideCard signedIn={Boolean(user)} />}
            {SHOP_LIVE && <CurrentAffairsButton />}
            <section className="space-y-3">
              <h2 className="text-lg font-black text-white">SSB Drills</h2>
              {drillGrid}
            </section>
            <ExamSection />
            {loaded && direct && <ReferFriendCard signedIn={Boolean(user)} onRequireAuth={() => setAuthOpen(true)} />}
            {showUpsell && <LockedPreview locked={lockedPpdt} previews={previews} onUnlock={() => openCheckout('monthly')} />}
            <Carousel slides={slides} />
            {showUpsell && (
              <PlansSection
                onMonthly={() => openCheckout('monthly')}
                onPass={() => openCheckout('pass')}
                onLifetime={() => openCheckout('lifetime')}
                onCapsules={() => openTab('exam')}
              />
            )}
            {reporting}
            {direct && (
              <>
                <VideoSection />
                <Testimonials />
                <ApplyButton />
              </>
            )}
          </>
        )}

        {activeTab === 'exam' && <ExamSection />}

        {activeTab === 'packs' && !institute && <MiniPacksSection />}

        {activeTab === 'ssb' && !drill && (
          <>
            <section className="space-y-3">
              <h2 className="text-lg font-black text-white">SSB Drills</h2>
              {drillGrid}
            </section>
            {reporting}
          </>
        )}

        {activeTab === 'ssb' && drill && (
          <button
            type="button"
            onClick={() => setDrill(null)}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> All SSB drills
          </button>
        )}

        {activeTab === 'ssb' && drill === 'ppdt' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-white">
                PPDT Projector Scenarios ({scenarios.length})
              </h2>
              {!isPro && direct && (
                <button
                  onClick={() => openCheckout()}
                  className="text-xs font-bold text-amber-400 hover:underline"
                >
                  Unlock all for ₹{PRO_PRICE_INR}/month →
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {scenarios.map((sc) => {
                const locked = !sc.is_free && !isPro;
                return (
                  <div
                    key={sc.id}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Until it is attempted, a card shows a blurred picture from another test, never its own: the first look must happen under the timer. */}
                      {!locked && sc.image_url && attemptedPpdtIds.has(sc.id) ? (
                        <img
                          src={mediaUrl(sc.image_url, { thumb: true })}
                          alt={sc.title}
                          loading="lazy"
                          className="w-16 h-12 rounded-lg object-cover grayscale shrink-0 ring-1 ring-white/10"
                        />
                      ) : previews[sc.id] ? (
                        <img
                          src={previews[sc.id]}
                          alt=""
                          loading="lazy"
                          className="w-16 h-12 rounded-lg object-cover shrink-0 ring-1 ring-white/10"
                        />
                      ) : (
                        <div className="w-16 h-12 rounded-lg bg-slate-800 shrink-0 ring-1 ring-white/10" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded ${
                              sc.is_free
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-amber-500/15 text-amber-400'
                            }`}
                          >
                            {sc.is_free ? 'FREE' : 'PRO'}
                          </span>
                          <span className="text-[11px] text-slate-500">{sc.difficulty}</span>
                        </div>
                        <h3 className="text-sm font-bold text-white mt-1.5">{sc.title}</h3>
                      </div>
                    </div>

                    {locked ? (
                      <button
                        onClick={() => openCheckout()}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1.5 shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" /> Unlock
                      </button>
                    ) : attemptedPpdtIds.has(sc.id) ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Link
                          href={`/ppdt/${sc.id}/results`}
                          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold"
                        >
                          Results
                        </Link>
                        <Link
                          href={`/ppdt/${sc.id}`}
                          className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry
                        </Link>
                      </div>
                    ) : (
                      <Link
                        href={`/ppdt/${sc.id}`}
                        className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Start
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'ssb' && drill === 'tat' && <TatSection isPro={isPro} onUnlock={() => openCheckout()} />}

        {activeTab === 'ssb' && drill === 'wat' && <WatSection isPro={isPro} onUnlock={() => openCheckout()} />}

        {activeTab === 'ssb' && drill === 'srt' && <SrtSection isPro={isPro} onUnlock={() => openCheckout()} />}

        {activeTab === 'ssb' && drill === 'oir' && (
          <section className="space-y-3">
            <h2 className="text-lg font-black text-white">OIR Tests (Verbal + Figure Reasoning)</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {oirList.map((set) => {
                const locked = !set.is_free && !isPro;
                return (
                  <div
                    key={set.key}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded ${
                          set.is_free
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {set.is_free ? 'FREE' : 'PRO'}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-1.5">{set.title}</h3>
                    </div>
                    {locked ? (
                      <button
                        onClick={() => openCheckout()}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1.5 shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" /> Unlock
                      </button>
                    ) : (
                      <Link
                        href={set.href}
                        className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0"
                      >
                        Start OIR
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'ssb' && drill === 'vault' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-white">
                Saved Narration Audio &amp; Reports ({attempts.length})
              </h2>
              {!user && (
                <button
                  onClick={() => setAuthOpen(true)}
                  className="text-xs font-bold text-amber-400 underline"
                >
                  Sign in to sync across devices
                </button>
              )}
            </div>

            {attempts.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center">
                <Mic className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-white">No recorded drills yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {attempts.map((att, idx) => (
                  <div
                    key={att.id || idx}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-amber-400">
                          {att.attempt_type}
                        </span>
                        <h3 className="text-sm font-bold text-white">{att.scenario_title}</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-black">
                        {att.total_score} / {att.max_score}
                        {att.attempt_type === 'WAT' && ' words'}
                        {(att.attempt_type === 'SRT' || att.attempt_type === 'OPAM') && ' answered'}
                        {att.attempt_type === 'CSSS' && ' correct'}
                      </span>
                    </div>

                    {att.audio_url && (
                      <audio controls preload="none" src={att.audio_url} className="w-full h-9" />
                    )}

                    {att.transcript && (
                      <p className="text-xs text-slate-300 bg-slate-950 p-3 rounded-lg border border-slate-800">
                        {att.transcript}
                      </p>
                    )}

                    {user && att.id && att.transcript && (
                      <Link
                        href={`/report/${att.id}`}
                        className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> View Full 15-OLQ Report
                      </Link>
                    )}

                    {user && att.id && (att.attempt_type === 'SRT' || att.attempt_type === 'WAT') && ((att as any).payload_mode ?? (att as any).payload?.mode) === 'type' && (
                      <Link
                        href={`/${att.attempt_type.toLowerCase()}/report/${att.id}`}
                        className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> View AI Psychologist Feedback
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Outside <main>: its entrance animation would stop the button floating on screen. */}
      <HomeUpsellNudge
        enabled={showUpsell && activeTab === 'home' && !proOpen && !authOpen}
        triedCount={attempts.length}
        onSeePlans={() => {
          if (activeTab !== 'home') openTab('home');
          setTimeout(scrollToPlans, 50);
        }}
      />
      {activeTab === 'home' && direct && <ContactCadetButton signedIn={Boolean(user)} onRequireAuth={() => setAuthOpen(true)} />}

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800 grid h-14" style={{ gridTemplateColumns: `repeat(${tabs.length + (showShop ? 1 : 0)}, minmax(0, 1fr))` }}>
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => openTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                activeTab === item.id ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              {item.label}
            </button>
          );
        })}
        {showShop && (
          <Link href="/shop" className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-slate-400">
            <Shirt className="w-5 h-5" />
            Shop
          </Link>
        )}
      </nav>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={loadData} />
      <ProCheckoutModal
        open={proOpen}
        onClose={() => setProOpen(false)}
        userEmail={user?.email}
        isPro={isPro}
        proUntil={proUntil}
        onSuccess={loadData}
        onRequireAuth={() => setAuthOpen(true)}
        initialPlan={proPlan}
      />
    </div>
  );
}
