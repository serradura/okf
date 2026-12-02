/* ── tags ── */
const tagSel=new Set(), tagTypes=new Set(), tagDirs=new Set();
/* Does this concept survive the tags view's type/dir filters? Tags are counted
   and listed over the surviving concepts only; a tag left with none disappears. */
function tagMatch(id){return (tagTypes.size===0||tagTypes.has(typeOf[id]||'Untyped'))&&(tagDirs.size===0||[...tagDirs].some(d=>underDir(dirOf(id),d)));}
function renderTagChips(){
 const after=()=>{renderTagChips();renderCloud();};
 chipRow(document.getElementById('tag-ftypes'),typeItems(types),'data-t',t=>tagTypes.has(t),t=>{toggleSet(tagTypes,t);after();});
 chipRow(document.getElementById('tag-fdirs'),dirItems(graphDirs),'data-dir',d=>tagDirs.has(d),d=>{toggleSet(tagDirs,d);after();});
 const n=tagTypes.size+tagDirs.size;const b=document.getElementById('tag-filters-btn');
 b.classList.toggle('on-filter',n>0);b.querySelector('.fbadge').textContent=n;}
function initTags(){inited.tags=true;
 const tf=document.getElementById('tag-filters');
 document.getElementById('tag-filters-btn').onclick=()=>tf.classList.toggle('open');
 document.getElementById('tag-filters-close').onclick=()=>tf.classList.remove('open');
 document.getElementById('tag-filters-reset').onclick=()=>{tagTypes.clear();tagDirs.clear();renderTagChips();renderCloud();};
 renderTagChips();renderCloud();}
function renderCloud(){const s=(q.tags||'').toLowerCase();
 // Uniform chip size, ordered by frequency (descending); the background tint scales
 // with occurrence count (a heatmap), ties keep insertion order. Max is over every
 // surviving tag so the scale stays stable while searching.
 const counted=Object.entries(TAGS).map(([t,ids])=>[t,ids.filter(tagMatch)]).filter(([,ids])=>ids.length>0);
 const entries=counted.filter(([t])=>!s||t.toLowerCase().includes(s)).sort((a,b)=>b[1].length-a[1].length);
 const max=Math.max(1,...counted.map(([,ids])=>ids.length));
 const total=Object.keys(TAGS).length;
 document.getElementById('tag-cnt').textContent=(counted.length===total?total:counted.length+' of '+total)+' distinct tags';
 const el=document.getElementById('tag-cloud');
 el.innerHTML=entries.map(([t,ids])=>
  `<button class="tcloud${tagSel.has(t)?' on':''}" data-tag="${esc(t)}" style="--heat:${(6+ids.length/max*36).toFixed(0)}%">${esc(t)}<b>${ids.length}</b></button>`).join('');
 el.querySelectorAll('.tcloud').forEach(b=>b.onclick=()=>{const t=b.dataset.tag;
  if(tagSel.has(t))tagSel.delete(t);else tagSel.add(t);b.classList.toggle('on');renderTagDetail();});
 renderTagDetail();}
function renderTagDetail(){const el=document.getElementById('tag-detail');
 if(!tagSel.size){el.innerHTML='<p class="empty">Select a tag to see the concepts that carry it.</p>';return;}
 const ids=[...new Set([...tagSel].flatMap(t=>(TAGS[t]||[]).filter(tagMatch)))].sort();
 el.innerHTML=`<div class="shead" style="margin-top:6px"><h2>${[...tagSel].map(esc).join(' · ')}</h2><span class="cnt">${ids.length} concepts</span></div>
  <div class="tlist">${ids.map(id=>{const ty=typeOf[id]||'Untyped';const cc=color[ty]||'#64748b';
   return `<button class="titem" data-id="${esc(id)}"><span class="dot" style="background:${cc}"></span><span class="tt">${esc((byId[id]||{}).title||id)}</span><span class="ty">${esc(ty)}</span></button>`;}).join('')}</div>`;
 el.querySelectorAll('.titem').forEach(b=>b.onclick=()=>goToGraph(b.dataset.id));}

