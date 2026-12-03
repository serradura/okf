/* ── graph filters (slide-over) ── */
/* Three groups, one grammar: empty means everything, a click narrows, a second
   click puts it back. Types used to be the odd one out — a `hiddenTypes` set
   where every type showed until you clicked one *away* — so the same chip
   component meant "include" under Dirs and Tags and "exclude" two rows above,
   and meant "include" again on the catalog's own type chips one view over. That
   is a rule a reader has to learn per panel instead of once. Within a group
   selections union (Service *or* Charter); across groups they intersect. */
const activeTypes=new Set(), activeTags=new Set(), activeDirs=new Set();
export const searchInput=document.getElementById('search');
const q={graph:'',catalog:'',files:'',tags:''};
function applyGraphFilter(){const s=q.graph.toLowerCase();const ids=ftMatch(q.graph);
 cy.nodes().forEach(n=>{if(n.isParent()||n.hasClass('dir')||n.hasClass('ix'))return;const id=n.data('id');const t=typeOf[id]||'Untyped';const nt=tagsOf[id]||[];
  const hay=(n.data('title')+' '+t+' '+nt.join(' ')+' '+(descOf[id]||'')).toLowerCase();
  const txt=ids?ids.has(id):(!s||hay.includes(s));
  const m=txt&&(activeTypes.size===0||activeTypes.has(t))&&(activeTags.size===0||nt.some(x=>activeTags.has(x)))&&(activeDirs.size===0||[...activeDirs].some(d=>underDir(dirOf(id),d)));
  n.style('display',m?'element':'none');});
 /* Cluster mode draws a box around each directory's concepts. When a filter
    hides every concept in one, hide the now-empty box too (and bring it back
    when one survives) — the same rule fitBox already uses to leave stale boxes
    out of the fit, now applied to what is drawn.
    Leaf descendants, not children: a box nests other boxes now, and an
    intermediate directory holding nothing directly has no children but its
    sub-boxes — `children()` read it as empty and took the whole branch beneath
    it off the canvas. One pass still does it, because the predicate is what
    knows about depth, not the loop. */
 cy.nodes(':parent').forEach(p=>p.style('display',p.descendants().some(c=>!c.isParent()&&c.style('display')!=='none')?'element':'none'));
 /* A loosened filter brings back nodes the layout never placed — they return at
    whatever coordinates the pre-cluster force layout left them at, dragging
    their box across the canvas. Re-tile when that happens. Narrowing never
    re-runs: the visible set only shrinks, and every survivor is already laid. */
 if(clustered&&clusterLaid&&cy.nodes(':visible').some(n=>!n.isParent()&&!clusterLaid.has(n.id())))clusterLayout();
 ixVisibility();
 linkVisibility();
 relaxZoom();
 bridgeSync();}
function fbadge(){const c=activeTypes.size+activeTags.size+activeDirs.size;const b=document.getElementById('btn-filters');
 b.classList.toggle('on-filter',c>0);b.querySelector('.fbadge').textContent=c;ctlBadge();syncFacets();}
/* mirror the active view's tool state onto the ⚙ toggle — when the sheet is
   folded away on mobile, an active filter must still call out from the bar */
function ctlBadge(){const b=document.getElementById('btn-controls');if(!b)return;
 let c=0;
 if(view==='graph')c=activeTypes.size+activeTags.size+activeDirs.size;
 else if(view==='files'){try{c=(fileTypeCombo.get()?1:0)+(fileTagCombo.get()?1:0);}catch(err){}}
 b.classList.toggle('on-filter',c>0);b.querySelector('.fbadge').textContent=c;}
const ftypes=document.getElementById('ftypes'), ftags=document.getElementById('ftags'), fdirs=document.getElementById('fdirs');
/* Every directory a concept lives in, plus each of their ancestors — so a chip
   exists for an intermediate directory that holds nothing itself but whose
   subtree does. The root is listed only when concepts actually sit there. */
const graphDirs=(()=>{const s=new Set();
 NODES.forEach(n=>{let d=dirOf(n.id);if(d==='.'){s.add('.');return;}while(d){s.add(d);d=dirParent(d);}});
 return [...s].sort((a,b)=>a==='.'?-1:b==='.'?1:(a<b?-1:a>b?1:0));})();
/* Counted by the same prefix rule the chip filters with, so the number on a
   chip is exactly how many concepts clicking it leaves — the root's count is
   its own, since "." is a prefix of nothing. */
const dirCount={};graphDirs.forEach(d=>{dirCount[d]=NODES.filter(n=>underDir(dirOf(n.id),d)).length;});
const tagsByCount=Object.entries(TAGS).sort((a,b)=>b[1].length-a[1].length).map(e=>e[0]);
const dotFor=t=>`<span class="dot" style="background:${color[t]}"></span>`;
const toggleSet=(s,v)=>{s.has(v)?s.delete(v):s.add(v);};
/* One renderer for every filter chip group (graph, catalog and tags views):
   paints the items with their current state class and wires the toggle. */
/* `label` is separate from `v` for one reason: the root directory's value is
   "." and its label "(root)", and a chip that filtered on what it displayed
   would be filtering on a spelling the data never uses. */
function chipRow(el,items,attr,isOn,onToggle){
 el.innerHTML=items.map(o=>`<span class="chip${isOn(o.v)?' on':''}" ${attr}="${esc(o.v)}">${o.dot||''}${esc(o.label==null?o.v:o.label)} <span class="c">${o.n}</span></span>`).join('');
 el.querySelectorAll('.chip').forEach(ch=>ch.onclick=()=>onToggle(ch.getAttribute(attr)));}
const typeItems=list=>list.map(t=>({v:t,n:(TYPES[t]||[]).length,dot:dotFor(t)}));
const dirItems=list=>list.map(d=>({v:d,label:d==='.'?'(root)':d,n:dirCount[d]}));
const tagItems=list=>list.map(t=>({v:t,n:(TAGS[t]||[]).length}));
/* The find box narrows the chips themselves; while it is empty, tags cap at the
   top 40 so a busy bundle doesn't flood the panel — searching reaches ALL tags. */
const fsearch=document.getElementById('filter-search');
/* The finder matches what the reader sees, so typing "root" reaches the chip
   labelled (root) even though its value is ".". */
const dirMatch=qq=>d=>!qq||(d==='.'?'(root)':d).toLowerCase().includes(qq);
function syncFilterChips(){const qq=fsearch.value.trim().toLowerCase();const match=v=>!qq||v.toLowerCase().includes(qq);
 const after=()=>{syncFilterChips();applyGraphFilter();fbadge();};
 chipRow(ftypes,typeItems(types.filter(match)),'data-t',t=>activeTypes.has(t),t=>{toggleSet(activeTypes,t);after();});
 chipRow(fdirs,dirItems(graphDirs.filter(dirMatch(qq))),'data-dir',d=>activeDirs.has(d),d=>{toggleSet(activeDirs,d);after();});
 chipRow(ftags,tagItems(qq?tagsByCount.filter(match):tagsByCount.slice(0,40)),'data-tag',t=>activeTags.has(t),t=>{toggleSet(activeTags,t);after();});}
fsearch.oninput=syncFilterChips;
syncFilterChips();
// Fit the graph to the currently-visible nodes after a view swap settles (two rAFs
// so the container has resized), reusing the working fitGraph implementation.
function fitVisible(){requestAnimationFrame(()=>requestAnimationFrame(fitGraph));}
function focusGraphType(t){setView('graph');clearSets();activeTypes.add(t);syncFilterChips();applyGraphFilter();fbadge();fitVisible();}
function focusGraphDir(d){setView('graph');clearSets();activeDirs.add(d);syncFilterChips();applyGraphFilter();fbadge();fitVisible();}
function focusGraphTag(t){setView('graph');clearSets();activeTags.add(t);syncFilterChips();applyGraphFilter();fbadge();fitVisible();}
const clearSets=()=>{activeTypes.clear();activeTags.clear();activeDirs.clear();};
function clearGraphFilter(){clearSets();syncFilterChips();applyGraphFilter();fbadge();fitVisible();}
/* Is the graph focused on exactly this facet and nothing else? Only then is a
   second click on the chip an undo — with any other filter in play, clearing
   would throw away more than the click put there, so the chip re-focuses
   instead. This is also what lights the chip, so what you see and what the
   next click does are the same question, asked once. */
/* The two read alike now. They could not while types were subtractive: "focused
   on t" was `every other type hidden`, which a one-type bundle satisfies with
   nothing hidden at all — so an unfiltered graph read as focused, lit the chip,
   and spent the first click clearing nothing. */
function typeFocused(t){return !activeTags.size&&!activeDirs.size&&activeTypes.size===1&&activeTypes.has(t);}
function tagFocused(t){return !activeTypes.size&&!activeDirs.size&&activeTags.size===1&&activeTags.has(t);}
/* The chips are filter indicators, so they repaint wherever the badge does —
   that way a filter cleared from the slide-over un-lights the chip too. */
function syncFacets(){
 sideBody.querySelectorAll('[data-focus-type]').forEach(b=>b.classList.toggle('on',typeFocused(b.getAttribute('data-focus-type'))));
 sideBody.querySelectorAll('[data-focus-tag]').forEach(b=>b.classList.toggle('on',tagFocused(b.getAttribute('data-focus-tag'))));}
const filtersEl=document.getElementById('filters');
document.getElementById('btn-filters').onclick=()=>filtersEl.classList.toggle('open');
document.getElementById('filters-close').onclick=()=>filtersEl.classList.remove('open');
document.getElementById('filters-reset').onclick=()=>{clearSets();syncFilterChips();applyGraphFilter();fbadge();};

