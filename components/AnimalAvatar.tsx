import React from 'react';

// Colourful flat animal avatars. `seed` picks the animal and the background.

const BACKGROUNDS: [string, string][] = [
  ['#f472b6', '#8b5cf6'],
  ['#22d3ee', '#3b82f6'],
  ['#fde047', '#f97316'],
  ['#4ade80', '#14b8a6'],
  ['#fb7185', '#f59e0b'],
  ['#a78bfa', '#ec4899'],
  ['#38bdf8', '#22c55e'],
  ['#facc15', '#ef4444'],
  ['#c084fc', '#06b6d4'],
  ['#34d399', '#a3e635'],
];

const INK = '#1f2937';

const Eyes = ({ y = 34, gap = 7, r = 2.6, x = 32 }: { y?: number; gap?: number; r?: number; x?: number }) => (
  <>
    <circle cx={x - gap} cy={y} r={r} fill={INK} />
    <circle cx={x + gap} cy={y} r={r} fill={INK} />
    <circle cx={x - gap + 0.9} cy={y - 0.9} r={r * 0.35} fill="#fff" />
    <circle cx={x + gap + 0.9} cy={y - 0.9} r={r * 0.35} fill="#fff" />
  </>
);

const Cheeks = ({ y = 41, gap = 12 }: { y?: number; gap?: number }) => (
  <>
    <circle cx={32 - gap} cy={y} r={2.6} fill="#fb7185" opacity={0.45} />
    <circle cx={32 + gap} cy={y} r={2.6} fill="#fb7185" opacity={0.45} />
  </>
);

const Smile = ({ y = 44 }: { y?: number }) => (
  <path d={`M28.5 ${y} Q32 ${y + 3.2} 35.5 ${y}`} stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
);

const ANIMALS: { name: string; draw: () => React.ReactNode }[] = [
  {
    name: 'Fox',
    draw: () => (
      <>
        <path d="M13 12 L26 26 L12 32 Z" fill="#f97316" />
        <path d="M51 12 L38 26 L52 32 Z" fill="#f97316" />
        <path d="M15 16 L22 25 L14 28 Z" fill="#7c2d12" />
        <path d="M49 16 L42 25 L50 28 Z" fill="#7c2d12" />
        <ellipse cx={32} cy={37} rx={19} ry={17} fill="#f97316" />
        <path d="M13 38 Q32 64 51 38 Q42 46 32 46 Q22 46 13 38 Z" fill="#fff7ed" />
        <Eyes y={34} gap={8} />
        <ellipse cx={32} cy={44} rx={3} ry={2.2} fill={INK} />
      </>
    ),
  },
  {
    name: 'Cat',
    draw: () => (
      <>
        <path d="M14 14 L24 24 L14 30 Z" fill="#a8a29e" />
        <path d="M50 14 L40 24 L50 30 Z" fill="#a8a29e" />
        <path d="M16 18 L21 24 L16 27 Z" fill="#fda4af" />
        <path d="M48 18 L43 24 L48 27 Z" fill="#fda4af" />
        <circle cx={32} cy={37} r={18} fill="#d6d3d1" />
        <path d="M26 20 Q32 24 38 20 M28 24 Q32 27 36 24" stroke="#78716c" strokeWidth={1.6} fill="none" />
        <Eyes y={35} gap={7} r={2.8} />
        <path d="M30 41 L34 41 L32 43 Z" fill="#fb7185" />
        <path d="M14 42 L24 43 M14 46 L24 45 M50 42 L40 43 M50 46 L40 45" stroke="#57534e" strokeWidth={1} />
        <Smile y={44} />
      </>
    ),
  },
  {
    name: 'Panda',
    draw: () => (
      <>
        <circle cx={17} cy={21} r={7} fill={INK} />
        <circle cx={47} cy={21} r={7} fill={INK} />
        <circle cx={32} cy={37} r={19} fill="#fff" />
        <ellipse cx={24.5} cy={35} rx={5} ry={6} fill={INK} transform="rotate(-20 24.5 35)" />
        <ellipse cx={39.5} cy={35} rx={5} ry={6} fill={INK} transform="rotate(20 39.5 35)" />
        <circle cx={25} cy={35} r={1.8} fill="#fff" />
        <circle cx={39} cy={35} r={1.8} fill="#fff" />
        <ellipse cx={32} cy={43} rx={3} ry={2} fill={INK} />
        <Smile y={46} />
      </>
    ),
  },
  {
    name: 'Bear',
    draw: () => (
      <>
        <circle cx={17} cy={21} r={7} fill="#92400e" />
        <circle cx={47} cy={21} r={7} fill="#92400e" />
        <circle cx={17} cy={21} r={3.5} fill="#fcd34d" />
        <circle cx={47} cy={21} r={3.5} fill="#fcd34d" />
        <circle cx={32} cy={37} r={19} fill="#b45309" />
        <ellipse cx={32} cy={44} rx={8} ry={6.5} fill="#fde68a" />
        <Eyes y={34} gap={7} />
        <ellipse cx={32} cy={41.5} rx={3} ry={2.1} fill={INK} />
        <Smile y={45} />
      </>
    ),
  },
  {
    name: 'Owl',
    draw: () => (
      <>
        <path d="M16 18 L22 26 L14 28 Z M48 18 L42 26 L50 28 Z" fill="#6d28d9" />
        <ellipse cx={32} cy={38} rx={19} ry={19} fill="#7c3aed" />
        <ellipse cx={32} cy={45} rx={11} ry={9} fill="#ddd6fe" />
        <circle cx={24} cy={33} r={7} fill="#fff" />
        <circle cx={40} cy={33} r={7} fill="#fff" />
        <circle cx={24} cy={33} r={3.4} fill={INK} />
        <circle cx={40} cy={33} r={3.4} fill={INK} />
        <circle cx={25} cy={32} r={1.1} fill="#fff" />
        <circle cx={41} cy={32} r={1.1} fill="#fff" />
        <path d="M29.5 39 L34.5 39 L32 44 Z" fill="#f59e0b" />
      </>
    ),
  },
  {
    name: 'Lion',
    draw: () => (
      <>
        <circle cx={32} cy={36} r={23} fill="#c2410c" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <circle key={i} cx={32 + Math.cos(a) * 21} cy={36 + Math.sin(a) * 21} r={5} fill="#ea580c" />;
        })}
        <circle cx={32} cy={37} r={15} fill="#fbbf24" />
        <circle cx={21} cy={25} r={3.5} fill="#fbbf24" />
        <circle cx={43} cy={25} r={3.5} fill="#fbbf24" />
        <Eyes y={35} gap={6} r={2.3} />
        <ellipse cx={32} cy={42} rx={5} ry={3.5} fill="#fef3c7" />
        <path d="M30 40 L34 40 L32 42.5 Z" fill="#7c2d12" />
        <Smile y={44} />
      </>
    ),
  },
  {
    name: 'Rabbit',
    draw: () => (
      <>
        <ellipse cx={24} cy={14} rx={5} ry={13} fill="#f5f5f4" />
        <ellipse cx={40} cy={14} rx={5} ry={13} fill="#f5f5f4" />
        <ellipse cx={24} cy={14} rx={2.4} ry={9} fill="#fda4af" />
        <ellipse cx={40} cy={14} rx={2.4} ry={9} fill="#fda4af" />
        <circle cx={32} cy={39} r={17} fill="#fafaf9" />
        <Eyes y={37} gap={6.5} />
        <Cheeks y={43} gap={11} />
        <path d="M30.5 42 L33.5 42 L32 44 Z" fill="#fb7185" />
        <rect x={30.3} y={46} width={3.4} height={3.4} rx={0.6} fill="#fff" stroke="#d6d3d1" strokeWidth={0.6} />
      </>
    ),
  },
  {
    name: 'Penguin',
    draw: () => (
      <>
        <ellipse cx={32} cy={36} rx={19} ry={21} fill="#1e293b" />
        <path d="M32 26 Q18 24 18 40 Q18 54 32 54 Q46 54 46 40 Q46 24 32 26 Z" fill="#fff" />
        <Eyes y={36} gap={6} />
        <path d="M28 42 L36 42 L32 46.5 Z" fill="#f59e0b" />
        <Cheeks y={44} gap={10} />
      </>
    ),
  },
  {
    name: 'Frog',
    draw: () => (
      <>
        <circle cx={21} cy={23} r={8} fill="#22c55e" />
        <circle cx={43} cy={23} r={8} fill="#22c55e" />
        <ellipse cx={32} cy={40} rx={21} ry={15} fill="#22c55e" />
        <circle cx={21} cy={23} r={5} fill="#fff" />
        <circle cx={43} cy={23} r={5} fill="#fff" />
        <circle cx={21} cy={23} r={2.6} fill={INK} />
        <circle cx={43} cy={23} r={2.6} fill={INK} />
        <path d="M20 42 Q32 52 44 42" stroke="#14532d" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Cheeks y={40} gap={15} />
      </>
    ),
  },
  {
    name: 'Tiger',
    draw: () => (
      <>
        <circle cx={17} cy={21} r={6.5} fill="#f97316" />
        <circle cx={47} cy={21} r={6.5} fill="#f97316" />
        <circle cx={32} cy={37} r={19} fill="#fb923c" />
        <path d="M32 18 L32 26 M26 19 L28 25 M38 19 L36 25 M13 34 L20 35 M13 40 L20 39 M51 34 L44 35 M51 40 L44 39" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
        <ellipse cx={32} cy={44} rx={9} ry={7} fill="#fff7ed" />
        <Eyes y={34} gap={7} />
        <path d="M29.5 41 L34.5 41 L32 43.5 Z" fill="#be123c" />
        <Smile y={45} />
      </>
    ),
  },
  {
    name: 'Koala',
    draw: () => (
      <>
        <circle cx={15} cy={27} r={9} fill="#9ca3af" />
        <circle cx={49} cy={27} r={9} fill="#9ca3af" />
        <circle cx={15} cy={27} r={5} fill="#f3f4f6" />
        <circle cx={49} cy={27} r={5} fill="#f3f4f6" />
        <circle cx={32} cy={38} r={17} fill="#d1d5db" />
        <Eyes y={35} gap={6.5} />
        <ellipse cx={32} cy={42} rx={4} ry={5} fill="#374151" />
        <Cheeks y={44} gap={11} />
      </>
    ),
  },
  {
    name: 'Monkey',
    draw: () => (
      <>
        <circle cx={14} cy={36} r={7} fill="#92400e" />
        <circle cx={50} cy={36} r={7} fill="#92400e" />
        <circle cx={14} cy={36} r={4} fill="#fcd9b6" />
        <circle cx={50} cy={36} r={4} fill="#fcd9b6" />
        <circle cx={32} cy={36} r={18} fill="#92400e" />
        <path d="M32 28 Q22 22 20 34 Q18 50 32 52 Q46 50 44 34 Q42 22 32 28 Z" fill="#fcd9b6" />
        <Eyes y={36} gap={5.5} />
        <circle cx={30.5} cy={42} r={0.9} fill={INK} />
        <circle cx={33.5} cy={42} r={0.9} fill={INK} />
        <Smile y={45} />
      </>
    ),
  },
];

export const AVATAR_COUNT = ANIMALS.length * BACKGROUNDS.length;

export function animalName(seed: number) {
  return ANIMALS[Math.abs(seed) % ANIMALS.length].name;
}

export function AnimalAvatar({ seed, size = 40, className = '' }: { seed: number; size?: number; className?: string }) {
  const s = Math.abs(Math.floor(seed || 0));
  const animal = ANIMALS[s % ANIMALS.length];
  const [c1, c2] = BACKGROUNDS[Math.floor(s / ANIMALS.length) % BACKGROUNDS.length];
  const id = `av-${s}`;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 rounded-full ${className}`}
      role="img"
      aria-label={`${animal.name} avatar`}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <circle cx={32} cy={32} r={32} fill={`url(#${id})`} />
      <circle cx={14} cy={52} r={4} fill="#fff" opacity={0.18} />
      <circle cx={53} cy={12} r={3} fill="#fff" opacity={0.22} />
      <g transform="translate(32 34) scale(0.86) translate(-32 -34)">{animal.draw()}</g>
    </svg>
  );
}
