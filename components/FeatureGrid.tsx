'use client';

import React from 'react';
import Link from 'next/link';

type Tile = {
  key: string;
  label: string;
  caption: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  badge?: string;
};

const Defs = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#FDE68A" />
      <stop offset="0.55" stopColor="#FBBF24" />
      <stop offset="1" stopColor="#B45309" />
    </linearGradient>
    <linearGradient id={`${id}-steel`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#CBD5E1" />
      <stop offset="0.5" stopColor="#64748B" />
      <stop offset="1" stopColor="#1E293B" />
    </linearGradient>
    <linearGradient id={`${id}-slate`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#475569" />
      <stop offset="1" stopColor="#0F172A" />
    </linearGradient>
    <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#BAE6FD" />
      <stop offset="1" stopColor="#0369A1" />
    </linearGradient>
    <radialGradient id={`${id}-glow`} cx=".5" cy=".5" r=".5">
      <stop offset="0" stopColor="#FBBF24" stopOpacity=".35" />
      <stop offset="1" stopColor="#FBBF24" stopOpacity="0" />
    </radialGradient>
  </defs>
);

const IconPpdt = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="pp" />
    <circle cx="48" cy="50" r="42" fill="url(#pp-glow)" />
    <rect x="10" y="16" width="64" height="58" rx="12" fill="url(#pp-steel)" />
    <rect x="16" y="22" width="52" height="46" rx="8" fill="#E2E8F0" />
    <rect x="16" y="22" width="52" height="46" rx="8" fill="url(#pp-slate)" opacity=".18" />
    <circle cx="34" cy="38" r="7" fill="#94A3B8" />
    <path d="M22 62c0-9 5-14 12-14s12 5 12 14z" fill="#94A3B8" />
    <circle cx="54" cy="42" r="5" fill="#CBD5E1" />
    <path d="M47 62c0-7 3-11 7-11s7 4 7 11z" fill="#CBD5E1" />
    <circle cx="64" cy="30" r="15" fill="#0F172A" fillOpacity=".25" />
    <circle cx="62" cy="28" r="14" fill="rgba(255,255,255,.18)" stroke="url(#pp-gold)" strokeWidth="5" />
    <path d="M72 38l12 12" stroke="url(#pp-gold)" strokeWidth="7" strokeLinecap="round" />
    <path d="M55 22a10 10 0 0 1 8-3" stroke="#fff" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
  </svg>
);

const IconCalc = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="ac" />
    <circle cx="48" cy="50" r="42" fill="url(#ac-glow)" />
    <rect x="18" y="12" width="60" height="72" rx="12" fill="url(#ac-slate)" />
    <rect x="25" y="19" width="46" height="18" rx="6" fill="url(#ac-sky)" />
    <path d="M32 28h14" stroke="#0C4A6E" strokeWidth="4" strokeLinecap="round" />
    <circle cx="33" cy="50" r="5" fill="url(#ac-steel)" />
    <circle cx="48" cy="50" r="5" fill="url(#ac-steel)" />
    <circle cx="63" cy="50" r="5" fill="url(#ac-steel)" />
    <circle cx="33" cy="64" r="5" fill="url(#ac-steel)" />
    <circle cx="48" cy="64" r="5" fill="url(#ac-steel)" />
    <rect x="57" y="58" width="12" height="20" rx="6" fill="url(#ac-gold)" />
    <circle cx="33" cy="76" r="0" />
  </svg>
);

const IconOir = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="oi" />
    <circle cx="48" cy="50" r="42" fill="url(#oi-glow)" />
    <path d="M48 12 84 30v38L48 86 12 68V30z" fill="url(#oi-slate)" />
    <path d="M48 12 84 30 48 48 12 30z" fill="url(#oi-steel)" />
    <path d="M12 30 48 48v38L12 68z" fill="url(#oi-sky)" />
    <path d="M84 30 48 48v38l36-18z" fill="url(#oi-gold)" />
    <circle cx="48" cy="30" r="6" fill="#E2E8F0" />
    <circle cx="30" cy="57" r="6" fill="#0C4A6E" fillOpacity=".55" />
    <circle cx="66" cy="57" r="6" fill="#78350F" fillOpacity=".5" />
    <path d="M48 48v38M12 30l36 18 36-18" stroke="#0F172A" strokeOpacity=".5" strokeWidth="2" fill="none" />
  </svg>
);

const IconOlq = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="ol" />
    <circle cx="48" cy="50" r="42" fill="url(#ol-glow)" />
    {[38, 27, 16].map((r, i) => (
      <polygon
        key={r}
        points={[0, 1, 2, 3, 4, 5]
          .map((k) => `${48 + r * Math.cos((Math.PI / 3) * k - Math.PI / 2)},${50 + r * Math.sin((Math.PI / 3) * k - Math.PI / 2)}`)
          .join(' ')}
        fill={i === 0 ? 'url(#ol-slate)' : 'none'}
        stroke="#64748B"
        strokeOpacity={0.9 - i * 0.2}
        strokeWidth="2"
      />
    ))}
    {[0, 1, 2, 3, 4, 5].map((k) => (
      <line key={k} x1="48" y1="50" x2={48 + 38 * Math.cos((Math.PI / 3) * k - Math.PI / 2)} y2={50 + 38 * Math.sin((Math.PI / 3) * k - Math.PI / 2)} stroke="#475569" strokeWidth="1.5" />
    ))}
    <polygon
      points={[33, 24, 35, 20, 30, 36]
        .map((r, k) => `${48 + r * Math.cos((Math.PI / 3) * k - Math.PI / 2)},${50 + r * Math.sin((Math.PI / 3) * k - Math.PI / 2)}`)
        .join(' ')}
      fill="url(#ol-gold)"
      fillOpacity=".88"
      stroke="#FDE68A"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    {[33, 24, 35, 20, 30, 36].map((r, k) => (
      <circle key={k} cx={48 + r * Math.cos((Math.PI / 3) * k - Math.PI / 2)} cy={50 + r * Math.sin((Math.PI / 3) * k - Math.PI / 2)} r="3.4" fill="#fff" />
    ))}
  </svg>
);

const IconLecturette = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="le" />
    <circle cx="48" cy="50" r="42" fill="url(#le-glow)" />
    <path d="M24 56h48l-6 28H30z" fill="url(#le-steel)" />
    <rect x="22" y="52" width="52" height="9" rx="4.5" fill="url(#le-gold)" />
    <rect x="45" y="30" width="6" height="24" rx="3" fill="#94A3B8" />
    <rect x="37" y="10" width="22" height="30" rx="11" fill="url(#le-gold)" />
    <path d="M42 18h12M42 24h12M42 30h12" stroke="#78350F" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
    <path d="M26 24a26 26 0 0 0 0 16M70 24a26 26 0 0 1 0 16" stroke="#7DD3FC" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    <path d="M18 18a38 38 0 0 0 0 28M78 18a38 38 0 0 1 0 28" stroke="#38BDF8" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" fill="none" />
  </svg>
);

const IconWat = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="wa" />
    <circle cx="48" cy="50" r="42" fill="url(#wa-glow)" />
    <rect x="14" y="14" width="58" height="68" rx="10" fill="url(#wa-steel)" />
    <rect x="20" y="20" width="46" height="56" rx="6" fill="#E2E8F0" />
    <path d="M28 34h30M28 46h30M28 58h18" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
    <path d="M74 26l10 10-30 30-14 4 4-14z" fill="url(#wa-gold)" />
    <path d="M44 56l10 10-14 4z" fill="#0F172A" fillOpacity=".55" />
  </svg>
);

const IconTat = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="ta" />
    <circle cx="48" cy="50" r="42" fill="url(#ta-glow)" />
    <rect x="24" y="12" width="56" height="46" rx="9" fill="url(#ta-slate)" transform="rotate(8 52 35)" />
    <rect x="14" y="28" width="60" height="52" rx="10" fill="url(#ta-steel)" />
    <rect x="20" y="34" width="48" height="40" rx="6" fill="#E2E8F0" />
    <circle cx="55" cy="45" r="6" fill="url(#ta-gold)" />
    <path d="M22 72l15-22 11 15 7-8 11 15z" fill="#64748B" />
  </svg>
);

const IconSrt = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="sr" />
    <circle cx="48" cy="50" r="42" fill="url(#sr-glow)" />
    <rect x="18" y="14" width="60" height="70" rx="10" fill="url(#sr-slate)" />
    <rect x="24" y="22" width="48" height="56" rx="6" fill="#E2E8F0" />
    <rect x="36" y="9" width="24" height="14" rx="6" fill="url(#sr-gold)" />
    <path d="M31 38l4 4 7-8M31 54l4 4 7-8" stroke="#B45309" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M49 39h16M49 55h16M31 68h34" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const IconCsss = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="cs" />
    <circle cx="48" cy="50" r="42" fill="url(#cs-glow)" />
    <rect x="12" y="18" width="72" height="50" rx="9" fill="url(#cs-steel)" />
    <rect x="18" y="24" width="60" height="38" rx="5" fill="url(#cs-slate)" />
    <path d="M40 76h16l4 8H36z" fill="url(#cs-steel)" />
    <path d="M36 34l-10 9 10 9M60 34l10 9-10 9" stroke="url(#cs-gold)" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconOpam = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="op" />
    <circle cx="48" cy="50" r="42" fill="url(#op-glow)" />
    <rect x="18" y="12" width="60" height="72" rx="11" fill="url(#op-slate)" />
    <circle cx="48" cy="34" r="11" fill="url(#op-gold)" />
    <path d="M30 60c0-10 8-15 18-15s18 5 18 15z" fill="url(#op-sky)" />
    <path d="M30 70h36M30 77h22" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const IconCustom = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="cu" />
    <circle cx="48" cy="50" r="42" fill="url(#cu-glow)" />
    <rect x="16" y="16" width="64" height="64" rx="12" fill="url(#cu-slate)" />
    <path d="M28 34h40M28 50h40M28 66h40" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
    <circle cx="56" cy="34" r="7" fill="url(#cu-gold)" />
    <circle cx="38" cy="50" r="7" fill="url(#cu-gold)" />
    <circle cx="60" cy="66" r="7" fill="url(#cu-gold)" />
  </svg>
);

const IconInterview = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="iv" />
    <circle cx="48" cy="50" r="42" fill="url(#iv-glow)" />
    <rect x="10" y="20" width="46" height="32" rx="9" fill="url(#iv-slate)" />
    <path d="M20 52l-4 10 14-10z" fill="url(#iv-slate)" />
    <path d="M20 31h26M20 40h18" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
    <rect x="44" y="40" width="42" height="28" rx="9" fill="url(#iv-gold)" />
    <path d="M76 68l4 9-13-9z" fill="url(#iv-gold)" />
    <rect x="61" y="46" width="8" height="13" rx="4" fill="#0F172A" />
    <path d="M57 54a8 8 0 0 0 16 0M65 62v3" stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
  </svg>
);

const IconVault = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden>
    <Defs id="va" />
    <circle cx="48" cy="50" r="42" fill="url(#va-glow)" />
    <rect x="14" y="20" width="68" height="18" rx="6" fill="url(#va-gold)" />
    <rect x="18" y="38" width="60" height="44" rx="8" fill="url(#va-steel)" />
    <rect x="36" y="48" width="24" height="9" rx="4.5" fill="#E2E8F0" />
  </svg>
);

interface Props {
  onSrt: () => void;
  onTat: () => void;
  onWat: () => void;
  onPpdt: () => void;
  onOir: () => void;
  onVault: () => void;
}

export function FeatureGrid({ onPpdt, onTat, onWat, onSrt, onOir, onVault }: Props) {
  const tiles: Tile[] = [
    { key: 'ppdt', label: 'PPDT', caption: 'Picture · Story · Voice', icon: <IconPpdt />, onClick: onPpdt },
    { key: 'oir', label: 'OIR', caption: '20 mock tests · figures', icon: <IconOir />, onClick: onOir },
    { key: 'calc', label: 'Attempt Calculator', caption: 'NDA · CDS · AFCAT · Army', icon: <IconCalc />, href: '/attempt-calculator', badge: 'FREE' },
    { key: 'tat', label: 'TAT', caption: '12 slides · 5 mocks', icon: <IconTat />, onClick: onTat },
    { key: 'wat', label: 'WAT', caption: '60 words · Type or write', icon: <IconWat />, onClick: onWat },
    { key: 'srt', label: 'SRT', caption: '60 situations · 30 min', icon: <IconSrt />, onClick: onSrt },
    { key: 'olq', label: 'OLQ Analysis', caption: 'Report on 15 OLQs', icon: <IconOlq />, href: '/olq' },
    { key: 'csss', label: 'CSSS', caption: 'Cognitive battery mocks', icon: <IconCsss />, href: '/csss' },
    { key: 'opam', label: 'OPAM', caption: 'Personality test', icon: <IconOpam />, href: '/opam' },
    { key: 'lect', label: 'Lecturette', caption: 'Spin a topic · 3 min', icon: <IconLecturette />, href: '/lecturette' },
    { key: 'interview', label: 'AI Interview', caption: 'PIQ · IO cross-questions', icon: <IconInterview />, href: '/interview', badge: 'NEW' },
    { key: 'custom', label: 'Custom Test', caption: 'Your picture · Your mix', icon: <IconCustom />, href: '/custom' },
    { key: 'vault', label: 'Vault', caption: 'Saved audio & reports', icon: <IconVault />, onClick: onVault },
  ];

  return (
    <section aria-label="Features" className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
      {tiles.map((t) => {
        const inner = (
          <>
            {t.badge && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-black tracking-widest">
                {t.badge}
              </span>
            )}
            <div className="feature-icon w-[84px] h-[84px] sm:w-24 sm:h-24">{t.icon}</div>
            <span className="mt-2 text-[15px] sm:text-base font-black text-white tracking-tight">{t.label}</span>
            <span className="text-[10.5px] text-slate-400 font-medium mt-0.5">{t.caption}</span>
          </>
        );
        const cls = 'feature-tile group relative flex flex-col items-center text-center pt-5 pb-4 px-2';
        return t.href ? (
          <Link key={t.key} href={t.href} className={cls}>
            {inner}
          </Link>
        ) : (
          <button key={t.key} type="button" onClick={t.onClick} className={cls}>
            {inner}
          </button>
        );
      })}
    </section>
  );
}
