import Link from 'next/link';

export default function ContactPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-300">
      <h1 className="text-2xl font-black text-white">Contact Us</h1>
      <p>For payment support, feedback, or technical queries regarding SSB Arena:</p>
      <p className="text-white font-bold">Support Email: support@ssbarena.in</p>
      <p>Brands, coaching institutes and creators: <Link href="/collaborate" className="font-bold text-amber-400">tell us about your collaboration idea</Link>.</p>
      <p>Response Time: Within 24 hours • Operating Location: Prayagraj, Uttar Pradesh, India.</p>
    </main>
  );
}
