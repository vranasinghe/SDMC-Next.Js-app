/**
 * JSON-LD <script>. The only allowed use of dangerouslySetInnerHTML (ESLint allow-list):
 * the payload is JSON.stringify output with every "<" escaped as <, exactly as
 * build.mjs jsonLd() does, so content can never close the script element.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
