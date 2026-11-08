import type { Metadata } from 'next';
import EditorWorkspace from '@/components/editor/EditorWorkspace';

export const metadata: Metadata = {
  title: 'Text to Handwriting Converter: Free Online Editor',
  description:
    'Paste your text and turn it into handwritten pages. Choose from 17 handwriting fonts, ruled or squared paper, ink colors and marker headings, then download a PDF.',
  alternates: { canonical: '/editor' },
};

export default function EditorPage() {
  return (
    <>
      {/* The workspace fills the screen with no room for a visible title. */}
      <h1 className="sr-only">Text to handwriting editor</h1>
      <EditorWorkspace />
    </>
  );
}
