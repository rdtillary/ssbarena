import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Footer } from '@/components/Footer';
import { ReferralClaim } from '@/components/ReferralClaim';
import { VisitTracker } from '@/components/VisitTracker';
import { AuthGate } from '@/components/onboarding/AuthGate';
import { ActivityTracker } from '@/components/ActivityTracker';
import { FamPayPrompt } from '@/components/FamPayPrompt';
import { ProUpsellPopup } from '@/components/ProUpsellPopup';
import { DownloadAppButton } from '@/components/DownloadAppButton';
import { ServiceWorker } from '@/components/ServiceWorker';
import { ErrorReporter } from '@/components/ErrorReporter';
import { BrandProvider } from '@/components/institute/BrandProvider';
import { SITE_URL } from '@/lib/seo-pages';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'SSB Arena — SSB Simulator for PPDT, OIR & Lecturette',
  description:
    'The SSB simulator: real 30-second PPDT perception, paper story writing, 1-minute voice narration with live transcription, timed OIR speed drills, Lecturette assessment and OLQ analysis.',
  applicationName: 'SSB Arena',
  appleWebApp: { capable: true, title: 'SSB Arena', statusBarStyle: 'black-translucent' },
  openGraph: {
    siteName: 'SSB Arena',
    locale: 'en_IN',
    type: 'website',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'SSB Arena — SSB ka simulator. SSB Pack ₹99' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  icons: { icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
};

export const viewport: Viewport = {
  themeColor: '#090D16',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen flex flex-col bg-[#090D16] text-slate-100 antialiased">
        <ReferralClaim />
        <VisitTracker />
        <ServiceWorker />
        <ErrorReporter />
        {/* Outside AuthGate so a ?fampay=1 link is remembered before sign-up. */}
        <FamPayPrompt />
        <BrandProvider>
        <div className="flex-1">
          <AuthGate>
            {children}
            <DownloadAppButton />
            <ProUpsellPopup />
            <ActivityTracker />
          </AuthGate>
        </div>
        <Footer />
        </BrandProvider>
      </body>
    </html>
  );
}
