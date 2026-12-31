const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// eslint-disable-next-line no-control-regex -- these are not legal in XML at all
const ILLEGAL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

/** The one escape helper for HTML, XML and SVG text and attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(ILLEGAL, '').replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}
