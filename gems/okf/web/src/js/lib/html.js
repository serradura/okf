/* ── lib/html: escaping for text and attributes ──
   Pure, like everything under lib/: no DOM and no page state at the top
   level, so web/test imports it under node as it is. */
// Quotes included, because this escape feeds attributes as well as text:
// `href="${esc(...)}"` breaks out of its own quoting the moment one survives.
// The Ruby half of the page escapes the same set (Rack::Utils.escape_html), and
// an escape whose safety depends on where the caller happens to interpolate it
// is the shape of the XSS this page's trust boundary exists to refuse.
export const esc=s=>(s==null?'':String(s)).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
