/* ── lib/status: the §5 trust rules ── (pure, see lib/html; trust.js says
   why each rule holds) */
import { esc } from "./html.js";
export const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
export const isExpired=sa=>!!sa&&/^\d{4}-\d{2}-\d{2}$/.test(sa)&&TODAY()>=sa;
/* One fold for every status keying — chips, facets, suppression — because the
   row carries the DECLARED value and the CLI folds case when it narrows: a
   `status: Stable` bundle otherwise grew duplicate facet chips filtering
   disjoint sets, and "Stable" cards wore a chip the default never earns. The
   raw spelling still renders as the chip's text; only keys fold. */
export const foldStatus=v=>{const s=String(v==null?'':v).trim().toLowerCase();return s||'stable';};
/* The folded value is a filter key, not a class name: §4.1 lets a producer
   declare `In Review`, which folded straight into the attribute became
   `class="status in review"` — two classes a stylesheet may already own. One
   token for the class, the raw spelling still the chip's text. */
export const statusSlug=v=>foldStatus(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'stable';
export const statusChip=c=>foldStatus(c.status)!=='stable'?`<span class="status ${esc(statusSlug(c.status))}">${esc(c.status)}</span>`:'';
/* An `unverified` tier is an answer, not an absence — but only once a concept
   declared `generated:`, since a v0.1 concept declaring neither would wear a
   chip about a family it never had. The catalog's trust facet gates on this
   same predicate: a tier shown on every card with no group to narrow on was
   the shape it took when the two were spelled separately.

   The rule's home is Ruby — Concept.shows_trust?, which the server's
   /node/meta and okf-tui both ask. This is the client-side twin, unavoidable
   because it runs over baked rows with no Ruby to call; a change to one is a
   change to both, and render_test.rb pins them equal so the copy cannot drift
   silently. */
export const showsTrust=c=>!!(c.trust&&!(c.trust==='unverified'&&!c.generated));
export const trustChip=c=>showsTrust(c)?`<span class="tier ${esc(c.trust)}">${esc(c.trust)}</span>`:'';
/* No `by` means v0.1 lifted this from a `timestamp`, which recorded no actor.
   Printing one would be the false provenance claim §5 exists to prevent. */
export const genChip=c=>c.generated_at?`<span class="mini">⌂ ${esc(c.generated_at)}${c.generated_by?' by '+esc(c.generated_by):''}</span>`:'';
