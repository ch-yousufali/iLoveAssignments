/** Structured data for search engines (schema.org JSON-LD). */
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  // "<" escaped so text inside the data can never close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
