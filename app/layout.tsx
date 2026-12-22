import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Figtree, Newsreader } from 'next/font/google';
import AppEffects from '../components/AppEffects';
import MiniPlayer from '../components/MiniPlayer';
import NoticeBar from '../components/NoticeBar';
import SiteHeader from '../components/SiteHeader';
import { SITE_URL } from '../lib/siteUrl';
import './globals.css';

const figtree = Figtree({ variable: '--font-figtree', subsets: ['latin'] });
const newsreader = Newsreader({ variable: '--font-newsreader', subsets: ['latin'], axes: ['opsz'] });

const description =
  'Find the studios, streets and stages behind real songs. Read the story, play 30 seconds, then plan the walk.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'VerseMap: stand where the song happened', template: '%s | VerseMap' },
  description,
  openGraph: { siteName: 'VerseMap', type: 'website', description },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${figtree.variable} ${newsreader.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a href="#main" className="btn btn-solid sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="mt-24 bg-mist">
          <div className="page flex flex-col gap-3 py-10 text-[15px] leading-6 text-muted md:flex-row md:justify-between">
            <p className="max-w-[56ch]">
              Cover art and 30-second previews come from Apple Music. Each photo is credited on its landmark page.
            </p>
            <div className="md:text-right">
              <p>Check opening hours before you travel, and respect private homes.</p>
              <Link href="/suggest" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-plaque">
                Suggest a landmark
              </Link>
            </div>
          </div>
        </footer>
        <MiniPlayer />
        <NoticeBar />
        <Suspense fallback={null}>
          <AppEffects />
        </Suspense>
      </body>
    </html>
  );
}
