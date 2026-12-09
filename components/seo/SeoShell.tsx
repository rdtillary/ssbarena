import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { SEO_PAGES } from '@/lib/seo';

/** Frame for the public SEO pages: header with a sign-up button, breadcrumb, CTA and related links. */
export function SeoShell({
  path,
  crumb,
  children,
  jsonLd,
}: {
  path: string;
  crumb: string;
  children: React.ReactNode;
  jsonLd?: object[];
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800/80 bg-slate-950/80">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link href="/" aria-label="SSB Arena home">
            <Logo compact />
          </Link>
          <Link
            href="/"
            className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-4 py-2"
          >
            Sign up free
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
          <Link href="/free-ssb-practice" className="hover:text-amber-400">Free SSB practice</Link>
          {path !== '/free-ssb-practice' && (
            <>
              <span className="mx-1.5">/</span>
              <span className="text-slate-400">{crumb}</span>
            </>
          )}
        </nav>

        {children}

        <SignUpCta />

        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">More free SSB resources</h2>
          <ul className="grid sm:grid-cols-2 gap-2">
            {SEO_PAGES.filter((p) => p.path !== path).map((p) => (
              <li key={p.path}>
                <Link
                  href={p.path}
                  className="block rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-200 hover:border-amber-500/60"
                >
                  {p.label} →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {jsonLd?.map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />
      ))}
    </div>
  );
}

export function SignUpCta({
  title = 'Practise the full SSB screening on SSB Arena',
  text = 'Timed PPDT with voice narration and OLQ analysis, full OIR sets, WAT, SRT, TAT and Lecturette. Your first PPDT and OIR sets are free.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="rounded-2xl border border-amber-500/50 bg-gradient-to-br from-amber-500/10 to-slate-900 p-5 space-y-3">
      <h2 className="text-lg font-black text-white">{title}</h2>
      <p className="text-sm text-slate-300">{text}</p>
      <Link
        href="/"
        className="inline-block rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2.5"
      >
        Create your free account
      </Link>
    </section>
  );
}

/** A simple dark table used on the info pages. */
export function InfoTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full text-sm">
        <thead className="bg-slate-900 text-slate-300">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="text-left font-semibold px-3 py-2 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-800 text-slate-200">
              {r.map((c, j) => (
                <td key={j} className="px-3 py-2 align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function Faqs({ faqs }: { faqs: { q: string; a: string }[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold text-white">Frequently asked questions</h2>
      {faqs.map((f) => (
        <details key={f.q} className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
          <summary className="cursor-pointer font-semibold text-slate-100">{f.q}</summary>
          <p className="mt-2 text-sm text-slate-300">{f.a}</p>
        </details>
      ))}
    </section>
  );
}
