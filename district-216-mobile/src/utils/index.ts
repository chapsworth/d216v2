export function createPageUrl(pageName: string) {
  return '/' + pageName.toLowerCase().replace(/ /g, '-');
}

/**
 * Strip HTML tags + decode common entities for display in plain <Text>.
 * Designed for event descriptions that come back from WordPress/Eventbrite
 * with markup like <h3>, <strong>, <br>, &nbsp;, &amp;, etc.
 */
export function htmlToPlainText(input?: string | null): string {
  if (!input) return '';
  let s = String(input);
  // Convert block/line breaks to newlines BEFORE stripping tags
  s = s.replace(/<\s*br\s*\/?>/gi, '\n');
  s = s.replace(/<\/\s*(p|div|h[1-6]|li|tr)\s*>/gi, '\n');
  s = s.replace(/<\s*li\s*[^>]*>/gi, '• ');
  // Remove all remaining tags
  s = s.replace(/<[^>]+>/g, '');
  // Decode common HTML entities
  const entities: Record<string, string> = {
    '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>',
    '&quot;': '"', '&apos;': "'", '&#39;': "'", '&hellip;': '…',
    '&mdash;': '—', '&ndash;': '–', '&rsquo;': '’', '&lsquo;': '‘',
    '&rdquo;': '”', '&ldquo;': '“',
  };
  s = s.replace(/&[a-z#0-9]+;/gi, (m) => entities[m.toLowerCase()] ?? m);
  // Numeric entities (&#123; / &#x7B;)
  s = s.replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)));
  s = s.replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)));
  // Collapse runs of blank lines and trim
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return s;
}
