import './globals.css';
import type { Metadata, Viewport } from 'next';
import { handwritingFontVariables, inter } from '@/lib/fonts';
import { GoogleAnalytics } from '@next/third-parties/google';
import { ADSENSE_CLIENT, GA_ID, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | ${SITE_TAGLINE} for Assignments`,
    // Page titles: "About | iLoveAssignments".
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    'text to handwriting',
    'text to handwriting converter',
    'handwritten assignment maker',
    'handwriting generator',
    'assignment writing',
    'handwritten notes PDF',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
    url: '/',
    title: `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
  // The code from Google Search Console's "HTML tag" verification method.
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
  // Links the site to the AdSense account (alongside public/ads.txt).
  other: { 'google-adsense-account': ADSENSE_CLIENT },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The phone keyboard shrinks the page instead of covering it, so the
  // editor's text box stays visible above the keyboard while typing.
  interactiveWidget: 'resizes-content',
  // Matches the black site header in the browser's address bar.
  themeColor: '#181416',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Light or dark follows the device setting (globals.css).
    <html lang="en">
      <body className={`${inter.variable} ${handwritingFontVariables} font-sans`}>{children}</body>
      {process.env.NODE_ENV === 'production' && GA_ID && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
