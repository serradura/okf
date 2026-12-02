/* ── §5 trust: one composition, both modes ──
   The catalog row carries generated_at/generated_by, the raw `generated`
   boolean, the derived `trust` tier (hyphenated, the wire spelling), the
   declared `status` and `stale_after` — so every view can say how much to
   believe a concept. Three rules, shared by the cards and the trust line:

   · status  — only a NON-default one. §5.4 defaults an absent status to
               `stable`, so badging that would chip every concept everywhere.
   · trust   — suppressed when unverified AND `generated` is undeclared: on a
               well-curated v0.1 bundle every concept has a lifted timestamp,
               so keying off generated_at would label every card "unverified".
               The raw boolean is the one predicate that gets this right.
   · expired — computed HERE, against the viewer's own today. A baked verdict
               is wrong from the next midnight and a static render lives for
               months; the page compares dates the way the CLI does. */
const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const isExpired=sa=>!!sa&&/^\d{4}-\d{2}-\d{2}$/.test(sa)&&TODAY()>=sa;
/* One fold for every status keying — chips, facets, suppression — because the
   row carries the DECLARED value and the CLI folds case when it narrows: a
   `status: Stable` bundle otherwise grew duplicate facet chips filtering
   disjoint sets, and "Stable" cards wore a chip the default never earns. The
   raw spelling still renders as the chip's text; only keys fold. */
const foldStatus=v=>{const s=String(v==null?'':v).trim().toLowerCase();return s||'stable';};
/* The folded value is a filter key, not a class name: §4.1 lets a producer
   declare `In Review`, which folded straight into the attribute became
   `class="status in review"` — two classes a stylesheet may already own. One
   token for the class, the raw spelling still the chip's text. */
const statusSlug=v=>foldStatus(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'stable';
const statusChip=c=>foldStatus(c.status)!=='stable'?`<span class="status ${esc(statusSlug(c.status))}">${esc(c.status)}</span>`:'';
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
const showsTrust=c=>!!(c.trust&&!(c.trust==='unverified'&&!c.generated));
const trustChip=c=>showsTrust(c)?`<span class="tier ${esc(c.trust)}">${esc(c.trust)}</span>`:'';
/* No `by` means v0.1 lifted this from a `timestamp`, which recorded no actor.
   Printing one would be the false provenance claim §5 exists to prevent. */
const genChip=c=>c.generated_at?`<span class="mini">⌂ ${esc(c.generated_at)}${c.generated_by?' by '+esc(c.generated_by):''}</span>`:'';
/* Two per-concept reads shared by the inspector and the files preview: the raw
   markdown body (rendered client-side) and the meta object {description,trust}.
   Live they hit /node and /node/meta (JSON); under EMBED both resolve from the
   baked payload — the trust fields read off the same catalog row the cards use,
   so the two modes compose one line from one ruleset. Never memoized in server
   mode, so on-disk edits keep reflecting. */
const EMBED_ROW=EMBED?Object.fromEntries((EMBED.catalog||[]).map(c=>[c.id,c])):null;
const rowTrust=c=>{if(!c)return null;const t={};
 if(showsTrust(c))t.tier=c.trust;
 if(c.generated_by)t.generated_by=c.generated_by;
 if(c.generated_at)t.generated_at=c.generated_at;
 if(c.status)t.status=c.status;
 if(c.stale_after)t.stale_after=c.stale_after;
 return Object.keys(t).length?t:null;};
const metaFromRow=c=>{const m={description:(c&&c.description)||''};const t=rowTrust(c);if(t)m.trust=t;return m;};
/* The one place meta reaches the DOM. Every producer-supplied string lands via
   textContent — never innerHTML — so no render path opens outside the
   sanitizer the bodies already pass through. */
function renderMeta(el,meta){el.textContent='';
 const desc=String((meta&&meta.description)||'').trim();
 if(desc)el.appendChild(document.createTextNode(desc));
 else{const e=document.createElement('span');e.className='empty';e.textContent='no description';el.appendChild(e);}
 const t=meta&&meta.trust;if(!t)return;
 const line=document.createElement('span');line.className='meta-trust';
 const chip=(cls,text)=>{const s=document.createElement('span');s.className=cls;s.textContent=text;line.appendChild(s);};
 if(t.tier)chip('tier '+t.tier,t.tier);
 if(t.generated_at)chip('gen',t.generated_at+(t.generated_by?' by '+t.generated_by:''));
 if(foldStatus(t.status)!=='stable')chip('status '+statusSlug(t.status),t.status);
 if(isExpired(t.stale_after))chip('stale','expired '+t.stale_after);
 if(line.childNodes.length)el.appendChild(line);}
function getNodeBody(id){return EMBED?Promise.resolve(EMBED.bodies[id]||''):fetch(NODE_ENDPOINT+'?id='+encodeURIComponent(id)).then(r=>r.ok?r.text():'');}
function getNodeMeta(id){return EMBED?Promise.resolve(metaFromRow(EMBED_ROW[id])):fetch(META_ENDPOINT+'?id='+encodeURIComponent(id)).then(r=>r.ok?r.json():{});}
function show(id){const n=byId[id];if(!n)return false;const ty=typeOf[id]||'Untyped';const c=color[ty]||'#64748b';
 shownId=id;const opened=openPanel();sideBody.scrollTop=0;
 sideBody.innerHTML=`<button type="button" class="type facet" data-focus-type="${esc(ty)}" title="Show only ${esc(ty)} in the graph"><span class="dot" style="background:${c}"></span>${esc(ty)}</button>
 <h2 class="title">${esc(n.title||id)}</h2><div class="desc loading" id="desc">loading…</div>
 <div class="tags">${(tagsOf[id]||[]).map(t=>`<button type="button" class="tag facet" data-focus-tag="${esc(t)}" title="Show only concepts tagged ${esc(t)}">${esc(t)}</button>`).join('')}</div>
 ${relList('Links to',outL[id])}${relList('Linked from',inL[id])}<div class="body" id="body"></div>`;
 sideBody.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>select(a.getAttribute('data-go')));
 /* Focus on the way in, clear on the way back out: the chip both sets the
    filter and undoes it, so the gesture never strands you in a filtered graph
    with the way back somewhere else. The inspected concept always carries the
    facet you clicked, so it survives its own filter and the panel stays on the
    concept you were reading — which is what makes the second click reachable. */
 sideBody.querySelectorAll('[data-focus-type]').forEach(b=>b.onclick=()=>{
  const t=b.getAttribute('data-focus-type');typeFocused(t)?clearGraphFilter():focusGraphType(t);});
 sideBody.querySelectorAll('[data-focus-tag]').forEach(b=>b.onclick=()=>{
  const t=b.getAttribute('data-focus-tag');tagFocused(t)?clearGraphFilter():focusGraphTag(t);});
 syncFacets();
 getNodeMeta(id).then(m=>{const d=document.getElementById('desc');if(d){renderMeta(d,m);d.classList.remove('loading');}}).catch(()=>{});
 const bodyEl=sideBody.querySelector('#body');
 getNodeBody(id).then(md=>{if(bodyEl.isConnected)renderMarkdown(bodyEl,md);}).catch(()=>{});
 return opened;}
/* One camera move per selection. When the click also opens the panel, the
   container is still animating (--side-w, .22s), so pan now and the debounced
   cy.resize() would shift the view again a moment later — the double movement.
   Instead wait for the panel to settle, resize once, then pan. cy.stop() first
   so rapid clicks replace the animation instead of queueing repeats.

   window.__camCenters mirrors a counter bumped just before each committed
   centre-pan. It is test-only instrumentation, invisible to users, and it
   exists because this fix has no other external observable: a panel-opening
   click must commit exactly one pan, and it must be the *deferred* one — read
   synchronously right after the tap the counter is still 0 (nothing fired), it
   reaches 1 once the 260ms defer elapses, and it never doubles. An immediate
   pan would read 1 on that first synchronous read.
   test/browser/specs/camera-races.spec.js pins all three. */
let centerTimer,centerCommits=0;window.__camCenters=0;
function centerOn(ele,delay){clearTimeout(centerTimer);
 const go=()=>{cy.resize();cy.stop();window.__camCenters=++centerCommits;cy.animate({center:{eles:ele},duration:450,easing:'ease-in-out-cubic'});};
 if(delay)centerTimer=setTimeout(go,260);else{cy.stop();window.__camCenters=++centerCommits;cy.animate({center:{eles:ele},duration:450,easing:'ease-in-out-cubic'});}}
/* Emphasise a node and its immediate neighbourhood. One gesture for a concept,
   a folder and a map: selection should mean the same thing on this canvas
   whatever was selected, and it used to mean three things — a concept dimmed the
   rest, a map did nothing, a folder node did nothing either. */
function focusNode(ele,opened){if(!ele||!ele.length)return;
 /* Dim the leaves and edges, never the compound area boxes: a parent's opacity
    cascades to the nodes inside it (effectiveOpacity), so dimming the boxes fades
    the whole graph — the selection and its neighbourhood included — and emphasis
    reads as nothing at all in cluster mode. The boxes stay put; the leaves carry
    the state. (Outside cluster mode there are no :parent nodes, so this is a
    no-op there.) */
 cy.elements().removeClass('hl');cy.elements().not(':parent').addClass('dim');
 /* With the link layer narrowed the arrows are hidden, so emphasis alone would
    highlight a neighbourhood joined by nothing visible. Bring this node's own
    links back first — the selection is exactly the moment they stop being
    noise and become the answer to something. */
 linkReveal(ele);
 ele.closedNeighborhood().removeClass('dim');ele.addClass('hl');
 centerOn(ele,opened);}
function select(id){const ele=cy.getElementById(id);if(!ele.length)return;const opened=show(id);
 focusNode(ele,opened);
 try{if(decodeURIComponent((location.hash||'').slice(1))!==id)location.hash=encodeURIComponent(id);}catch(e){}}
cy.on('tap','node',e=>{const t=e.target;
 if(t.hasClass('dir')){showDir(t.id().slice(DIR.length)||'.');return focusNode(t,true);}
 if(t.hasClass('ix')){showDir(t.data('dir')||'.');return focusNode(t,true);}
 /* A box's id carries the directory verbatim — "." included — so the tap needs
    no unmangling of a display label back into a path. */
 if(t.isParent()){const id=t.id();return showDir(id.indexOf('box::')===0?id.slice(5):'.');}
 select(t.id());});
/* Clear the focus: drop the dim/highlight and let the hash forget the node, so a
   reload does not reselect it. Tapping empty canvas does this — but a dense graph
   leaves almost no empty canvas to hit, so Esc is bound to it too (keydown). */
function deselect(){cy.elements().removeClass('dim hl');try{if(location.hash)history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
cy.on('tap',e=>{if(e.target===cy)deselect();});

