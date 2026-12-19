/* ── catalog ── */
let CATALOG=null;
/* Resolves the rich per-concept rows once (inlined under EMBED, fetched live
   otherwise) and fills descOf on the way, so even the pre-index substring
   fallback can match a graph node by its leaf description. */
function getCatalog(){return CATALOG||(CATALOG=(EMBED?Promise.resolve(EMBED.catalog):fetch(CATALOG_ENDPOINT).then(r=>r.json()).then(d=>d.concepts)).then(list=>{list.forEach(c=>{descOf[c.id]=c.description||'';});return list;}));}
const catActiveTypes=new Set(), catActiveDirs=new Set(), catActiveTags=new Set(),
 catActiveStatus=new Set(), catActiveTrust=new Set();
/* The two §5 facets, counted off the catalog — it is the only payload that
   knows them, so they cannot be built at boot like types and tags. Status
   counts the EFFECTIVE value (absent reads stable, the same rule --status
   narrows by); trust counts the derived tier. A facet with nothing to say
   stays hidden: the status group needs at least one DECLARED status, and the
   trust group at least one concept whose tier the page is willing to claim —
   otherwise every v0.1 bundle would wear a row of chips saying only
   "unverified". `showsTrust` is that willingness, and all three of the gate,
   the counts and the narrowing read it, so the facet describes exactly the
   cards wearing a tier chip. Counting rows the page shows no chip for made it
   read "unverified 3" over two chipped cards, and narrow to three. */
let catStatusCounts={}, catTrustCounts={}, catShowStatus=false, catShowTrust=false;
function catFacets(list){catStatusCounts={};catTrustCounts={};catShowTrust=false;
 list.forEach(c=>{const s=foldStatus(c.status);catStatusCounts[s]=(catStatusCounts[s]||0)+1;
  if(showsTrust(c)){catTrustCounts[c.trust]=(catTrustCounts[c.trust]||0)+1;catShowTrust=true;}});
 catShowStatus=list.some(c=>c.status);}
const facetByCount=counts=>Object.keys(counts).sort((a,b)=>counts[b]-counts[a]||a.localeCompare(b));
const facetItems=counts=>facetByCount(counts).map(v=>({v:v,n:counts[v]}));
const catByCount=types.slice().sort((a,b)=>(TYPES[b]||[]).length-(TYPES[a]||[]).length);
const catChip=t=>`<span class="chip" data-t="${esc(t)}"><span class="dot" style="background:${color[t]}"></span>${esc(t)} <span class="c">${(TYPES[t]||[]).length}</span></span>`;
function syncCatChips(){document.querySelectorAll('#cat-types .chip').forEach(c=>c.classList.toggle('on',catActiveTypes.has(c.getAttribute('data-t'))));
 const n=catActiveTypes.size+catActiveDirs.size+catActiveTags.size+catActiveStatus.size+catActiveTrust.size;
 const b=document.getElementById('cat-filters-btn');b.classList.toggle('on-filter',n>0);b.querySelector('.fbadge').textContent=n;}
function catToggle(t){toggleSet(catActiveTypes,t);renderCatFilters();renderCatalog();}
function wireCatChips(el){el.querySelectorAll('.chip').forEach(ch=>ch.onclick=()=>catToggle(ch.getAttribute('data-t')));}
/* The slide-over mirrors the graph filters — Types, Dirs, Tags — with one find
   box narrowing the chips of all three groups (tags cap at 40 until searched). */
function renderCatFilters(){const qq=(document.getElementById('cat-filter-search').value||'').trim().toLowerCase();
 const match=v=>!qq||v.toLowerCase().includes(qq);
 const after=()=>{renderCatFilters();renderCatalog();};
 chipRow(document.getElementById('cat-ftypes'),typeItems(catByCount.filter(match)),'data-t',t=>catActiveTypes.has(t),t=>{toggleSet(catActiveTypes,t);after();});
 chipRow(document.getElementById('cat-fdirs'),dirItems(graphDirs.filter(dirMatch(qq))),'data-dir',d=>catActiveDirs.has(d),d=>{toggleSet(catActiveDirs,d);after();});
 chipRow(document.getElementById('cat-ftags'),tagItems(qq?tagsByCount.filter(match):tagsByCount.slice(0,40)),'data-tag',t=>catActiveTags.has(t),t=>{toggleSet(catActiveTags,t);after();});
 const sItems=facetItems(catStatusCounts).filter(o=>match(o.v)), tItems=facetItems(catTrustCounts).filter(o=>match(o.v));
 document.getElementById('cat-fstatus-group').hidden=!(catShowStatus&&sItems.length);
 document.getElementById('cat-ftrust-group').hidden=!(catShowTrust&&tItems.length);
 chipRow(document.getElementById('cat-fstatus'),sItems,'data-status',s=>catActiveStatus.has(s),s=>{toggleSet(catActiveStatus,s);after();});
 chipRow(document.getElementById('cat-ftrust'),tItems,'data-trust',t=>catActiveTrust.has(t),t=>{toggleSet(catActiveTrust,t);after();});
 syncCatChips();}
function initCatalog(){inited.catalog=true;
 // Only the five most common types get inline chips; everything else — types,
 // dirs, tags — lives in the searchable slide-over, so a bundle with many
 // values doesn't flood the header.
 const quick=document.getElementById('cat-types');quick.innerHTML=catByCount.slice(0,5).map(catChip).join('');wireCatChips(quick);
 renderCatFilters();
 const cf=document.getElementById('cat-filters');
 document.getElementById('cat-filters-btn').onclick=()=>cf.classList.toggle('open');
 document.getElementById('cat-filters-close').onclick=()=>cf.classList.remove('open');
 document.getElementById('cat-filters-reset').onclick=()=>{catActiveTypes.clear();catActiveDirs.clear();catActiveTags.clear();
  catActiveStatus.clear();catActiveTrust.clear();renderCatFilters();renderCatalog();};
 document.getElementById('cat-filter-search').oninput=renderCatFilters;
 // The §5 facets only exist once the catalog is in, so the panel renders
 // twice: the chips boot knows immediately, then the two that had to wait.
 getCatalog().then(list=>{catFacets(list);renderCatFilters();renderCatalog();});}
function renderCatalog(){if(!CATALOG)return;getCatalog().then(list=>{const s=(q.catalog||'').toLowerCase();const ids=ftMatch(q.catalog);
 const rows=list.filter(c=>{if(catActiveTypes.size&&!catActiveTypes.has(c.type))return false;
  if(catActiveDirs.size&&![...catActiveDirs].some(d=>underDir(dirOf(c.id),d)))return false;
  if(catActiveTags.size&&!c.tags.some(t=>catActiveTags.has(t)))return false;
  if(catActiveStatus.size&&!catActiveStatus.has(foldStatus(c.status)))return false;
  if(catActiveTrust.size&&!(showsTrust(c)&&catActiveTrust.has(c.trust)))return false;
  if(ids)return ids.has(c.id);
  if(s){const hay=(c.title+' '+c.description+' '+c.type+' '+c.tags.join(' ')+' '+c.id).toLowerCase();if(!hay.includes(s))return false;}return true;});
 document.getElementById('cat-cnt').textContent=rows.length+' of '+list.length+' concepts';
 /* the catalog resolves asynchronously, so it reports its own count rather than
    being asked for one at a moment it may not have it yet */
 bridgeReport('catalog',rows.length,list.length);
 const g=document.getElementById('cat-grid');
 if(!rows.length){g.innerHTML='<div class="none">No concepts match — try clearing the filters.</div>';return;}
 g.innerHTML=rows.map(c=>{const cc=color[c.type]||'#64748b';
  const st=statusChip(c);
  const tr=trustChip(c);
  const tags=c.tags.slice(0,4).map(t=>`<span class="tag">${esc(t)}</span>`).join('');
  const ts=genChip(c);
  const sa=isExpired(c.stale_after)?`<span class="mini stale">⚠ expired ${esc(c.stale_after)}</span>`:'';
  const lk=(c.links_out+c.links_in)?`<span class="mini links">↳ ${c.links_out+c.links_in} links</span>`:'';
  return `<article class="card" tabindex="0" data-id="${esc(c.id)}">
   <div class="r1"><span class="badge"><span class="dot" style="background:${cc}"></span>${esc(c.type)}</span>${st}${tr}<span class="area">${esc(c.dir)}/</span></div>
   <h3>${esc(c.title)}</h3><p class="cd">${esc(c.description)||'<span class="empty">No description.</span>'}</p>
   <div class="cm">${tags}${ts}${sa}${lk}</div></article>`;}).join('');
 g.querySelectorAll('.card').forEach(el=>{const id=el.dataset.id;el.onclick=()=>goToGraph(id);
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();goToGraph(id);}};});});}

