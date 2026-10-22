import type { Metadata } from 'next';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import ContactForm from '@/components/site/ContactForm';
import FeedbackForm from '@/components/site/FeedbackForm';

export const metadata: Metadata = {
  title: 'Contact Us and Share Feedback',
  description:
    'Get in touch with the iLoveAssignments team, report a problem, or tell us how to make the handwriting converter better.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight">Contact us</h1>
        <p className="mt-4 text-lg text-stone-600">
          Have a question, suggestion, or issue? Send us a message and we will get back to you.
        </p>

        <div className="mt-10">
          <ContactForm />
        </div>

        <section id="feedback" className="mt-16 scroll-mt-24">
          <h2 className="text-2xl font-bold tracking-tight">Help us improve iLoveAssignments</h2>
          <p className="mt-3 text-stone-600">
            Tell us what works and what does not. It takes less than a minute and shapes what we build next.
          </p>
          <div className="mt-6">
            <FeedbackForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
