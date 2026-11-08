import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  alternates: { canonical: '/privacy' },
  description:
    'How iLoveAssignments handles your data: your text and files stay in your browser, plus how we use Google Analytics, advertising cookies and your choices.',
};

const linkClass = 'font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-3 text-stone-500">Last updated: 8 November 2026</p>

        <div className="mt-10 space-y-8 leading-relaxed text-stone-600">
          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Your text and files stay on your device</h2>
            <p className="mt-2">
              The handwriting editor and every PDF tool run inside your browser. The text you type and
              the PDFs, Word files and images you open are processed on your own device. They are not
              uploaded to our servers, and we never see, store or share them. Closing the tab clears them.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Information we collect</h2>
            <p className="mt-2">We collect only what is needed to run and improve the site:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="text-stone-800">Usage statistics</strong> through Google Analytics, such
                as which pages and tools are used, the type of device and browser, and the country a visit
                comes from. This never includes the text or files you work with.
              </li>
              <li>
                <strong className="text-stone-800">Messages you send us</strong> through the contact or
                feedback forms, including your name and email address if you choose to give them. The forms
                are delivered to us by{' '}
                <a href="https://formspree.io/legal/privacy-policy" className={linkClass} rel="noopener noreferrer" target="_blank">
                  Formspree
                </a>
                . We use these messages only to reply to you and to improve the site.
              </li>
              <li>
                <strong className="text-stone-800">Standard server logs</strong> kept by our hosting
                provider, such as IP address and request time, used for security and to keep the site
                running.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Cookies and Google Analytics</h2>
            <p className="mt-2">
              Google Analytics uses cookies to tell visits apart. You can block or delete cookies in your
              browser settings, or install the{' '}
              <a href="https://tools.google.com/dlpage/gaoptout" className={linkClass} rel="noopener noreferrer" target="_blank">
                Google Analytics opt-out browser add-on
              </a>
              . Learn more in{' '}
              <a href="https://policies.google.com/technologies/partner-sites" className={linkClass} rel="noopener noreferrer" target="_blank">
                how Google uses information from sites that use its services
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Advertising</h2>
            <p className="mt-2">
              To keep the site free, we may show ads served by Google AdSense. Third-party vendors,
              including Google, use cookies to serve ads based on a user&apos;s prior visits to this website
              or other websites. Google&apos;s use of advertising cookies enables it and its partners to
              serve ads to you based on your visit to this site and/or other sites on the Internet.
            </p>
            <p className="mt-3">
              You may opt out of personalized advertising by visiting{' '}
              <a href="https://adssettings.google.com" className={linkClass} rel="noopener noreferrer" target="_blank">
                Google Ads Settings
              </a>
              . You can also opt out of some third-party vendors&apos; use of cookies for personalized
              advertising at{' '}
              <a href="https://www.aboutads.info/choices/" className={linkClass} rel="noopener noreferrer" target="_blank">
                www.aboutads.info
              </a>
              . Ads are shown in isolated frames and cannot read the text or files you work with.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Children</h2>
            <p className="mt-2">
              The site is made for students, including school students, but we do not knowingly collect
              personal information from children. The tools work without an account, and the forms are
              optional. If you believe a child has sent us personal information, contact us and we will
              delete it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Your choices and rights</h2>
            <p className="mt-2">
              You can use every tool without giving us any personal information. You can ask us to see or
              delete any message you have sent us, and depending on where you live you may have further
              rights under local privacy laws. To make a request, use our{' '}
              <Link href="/contact" className={linkClass}>
                contact page
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Changes to this policy</h2>
            <p className="mt-2">
              If we change how we handle data, we will update this page and the date at the top. See also
              our{' '}
              <Link href="/terms" className={linkClass}>
                Terms and Conditions
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
