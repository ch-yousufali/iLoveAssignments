import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata: Metadata = {
  title: 'Terms and Conditions',
  alternates: { canonical: '/terms' },
  description: 'The terms and conditions for using iLoveAssignments.',
};

const SECTIONS = [
  {
    title: 'Use of the service',
    body: 'iLoveAssignments provides a browser-based tool that converts typed text into handwritten-style pages. You may use it to create documents for personal and educational purposes.',
  },
  {
    title: 'Your content',
    body: 'Text and files you work with are processed in your browser and are not uploaded to or stored on our servers. You are responsible for the content you create and for ensuring it complies with applicable laws and academic-integrity policies.',
  },
  {
    title: 'Privacy, analytics and advertising',
    body: (
      <>
        How we use Google Analytics, advertising cookies and the messages you send us is explained in our{' '}
        <Link href="/privacy" className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
          Privacy Policy
        </Link>
        .
      </>
    ),
  },
  {
    title: 'Acceptable use',
    body: 'You agree not to use the service for any unlawful purpose. Do not submit generated pages as your own handwriting where your school, university or organization requires work written by hand, and do not use the service to misrepresent authorship in any way that breaks their rules.',
  },
  {
    title: 'Intellectual property',
    body: 'The service, including its design and software, belongs to iLoveAssignments. The documents you generate from your own text remain yours.',
  },
  {
    title: 'No warranty',
    body: 'The service is provided on an "as is" basis without warranties of any kind. We do not guarantee that the service will be uninterrupted or error-free.',
  },
  {
    title: 'Limitation of liability',
    body: 'To the fullest extent permitted by law, iLoveAssignments is not liable for any indirect, incidental, or consequential damages arising from your use of the service.',
  },
  {
    title: 'Changes to these terms',
    body: 'We may update these terms from time to time. Continued use of the service after changes are posted means you accept the updated terms.',
  },
  {
    title: 'Contact',
    body: 'Questions about these terms can be sent through our Contact page.',
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Terms and Conditions</h1>
        <p className="mt-3 text-stone-500">Last updated: 8 November 2026</p>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-semibold tracking-tight">{section.title}</h2>
              <p className="mt-2 leading-relaxed text-stone-600">{section.body}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
