/* ── command palette: jump to a view always, to a sibling bundle when a hub is
   serving one, and to any concept in any hosted bundle when that hub answers
   /search. It began as the bundle switcher, gated on HUB_PATH — which meant ⌘K
   did not exist at all under a standalone `okf server` or in `okf render`
   output, the two modes most people meet first. Views are what earn the palette
   a place in every mode; bundles and concepts are the groups that come and go.
   The three are grouped rather than merged because the actions differ: a view is
   in-page and instant, a bundle is a page load that carries the view and layout
   across and deliberately drops the selected node, and a concept is the opposite
   of that — it is *only* a node, so it carries ?select= and nothing else.

   Concepts come last, and not because they matter least. They are the one group
   that arrives asynchronously, and a group that lands above the cursor moves the
   row under the user's fingers between the keystroke and the Enter. Last means
   results can only ever appear below what is already selected. ── */
/* The palette's one door from outside its IIFE. `var`, so the bridge below can
   guard on it before this section has run; assigned at the end of the IIFE, so
   nothing can open a palette that is only half-wired. */
var openPalette=null;
(function(){
 const ov=document.getElementById('sw'),input=document.getElementById('sw-input'),list=document.getElementById('sw-list');
 const isMac=/Mac|iP/.test(navigator.platform||'');
 const layout0=layoutSel?layoutSel.value:null;
 const HUB=HUB_PATH!==null;
 /* Only a hub can answer about every bundle at once, so this is null on a
    standalone server and in a static file — and there the group never exists. */
 const FINDS=SEARCH_ENDPOINT!==null;
 let active=0,lastFocus=null;
 /* the Concepts group's state: the rows, what the whole answer counted, the
    terms they came from (for the marks), and where the request is up to */
 let hits=[],hitTotal=0,hitTerms=[],hitState='',hitSeq=0,hitTimer=null;
 /* The rail is the source of truth for which views exist, so read it back
    rather than keeping a second list here that a new view could fall out of. */
 const VIEWS=[ ...document.querySelectorAll('.rail-item[data-view]') ].map(b=>{
  const l=b.querySelector('.ri-lbl'), ic=b.querySelector('.ri-ico');
  /* The icon comes from the rail with the label, so a view wears the same mark
     in both places and neither can drift from the other. It is this page's own
     static markup being copied within the page — not a body, not a payload — so
     it is not a render path the sanitizer has to cover. */
  return { v:b.getAttribute('data-view'), label:(l?l.textContent:'').trim()||b.getAttribute('data-view'), icon:ic?ic.innerHTML:'' };});
 /* the current bundle's display name — the topbar carries it already */
 const identEl=document.querySelector('#topbar .ident');
 const IDENT=identEl&&identEl.firstChild?identEl.firstChild.textContent.trim():(SELF_SLUG||'this bundle');
 const hit=(q,s)=>String(s||'').toLowerCase().includes(q);
 const matchViews=q=>VIEWS.filter(x=>!q||hit(q,x.label)||hit(q,x.v));
 const matchBundles=q=>HUB?SIBLINGS.filter(b=>!q||hit(q,b.title)||hit(q,b.slug)):[];
 /* carry the bundle-agnostic page state (view, layout) into the target — the
    selected node and hash are bundle-specific and deliberately dropped */
 function target(p){const ps=new URLSearchParams();
  try{if(typeof view==='string'&&view!=='graph')ps.set('view',view);
   if(layoutSel&&layoutSel.value!==layout0)ps.set('layout',layoutSel.value);}catch(err){}
  const qs=ps.toString();return qs?p+'?'+qs:p;}
 const grp=t=>`<li class="sw-grp">${t}</li>`;
 const opt=(i,inner)=>`<a ${inner.attrs} id="sw-opt-${i}" role="option" class="${(i===active?'active':'')+(inner.cls||'')}">${inner.html}</a>`;
 const note=t=>`<a class="none"><span>${t}</span></a>`;
 /* Mark the typed terms where they landed — the only thing on a hit row that
    says *why* it is here. Built by splitting the raw text and escaping each
    piece, never by wrapping tags around already-escaped text: a term like "amp"
    would otherwise cut an entity in half and put a <mark> inside it. */
 const rxEsc=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function hilite(text,terms){const s=text==null?'':String(text);
  if(!terms.length)return esc(s);
  const rx=new RegExp('('+terms.map(rxEsc).join('|')+')','ig');
  return s.split(rx).map((part,i)=>i%2?`<mark>${esc(part)}</mark>`:esc(part)).join('');}
 /* A hit names a node, so its URL carries ?select= and nothing else — the view
    and layout a bundle switch preserves are exactly what a node has to override.
    A hit in *this* bundle is not a navigation at all; go() selects it in place
    and this href only exists for ⌘-click, where a second tab is the point. */
 /* Three cases, not two. A hub row names another bundle and is addressed
    relative to its mount; a hub row for *this* bundle stays put; and a
    standalone row carries no slug at all, because one bundle has none to carry.
    Folding that third case into the first built '../undefined/' — a 404 on
    every result the palette returned. */
 const hitHref=c=>(c.slug==null||c.slug===SELF_SLUG?'':'../'+encodeURIComponent(c.slug)+'/')+'?select='+encodeURIComponent(c.id);
 const hitHtml=c=>`<span class="hit-top"><span class="hit-t">${hilite(c.title||c.id,hitTerms)}</span>`+
  (c.type?`<span class="hit-type">${esc(c.type)}</span>`:'')+
  (c.slug==null?'':`<span class="slug">${esc(c.slug)}</span>`)+`</span>`+
  (c.snippet?`<span class="hit-s">${hilite(c.snippet,hitTerms)}</span>`:'');
 /* Bundles lead, and on an empty box they are the only thing here: switching
    bundles is what the palette is for, and six views above them would push the
    answer below the fold to advertise a convenience. So views wait until what
    you typed reaches one, and arrive underneath, muted — found when wanted,
    silent when not. Standalone is the mirror image: no hub, no bundle to switch
    to, so views stop being the sideline and become the whole list.
    Headers only earn their line when both groups are up; over a lone list they
    label the obvious. Same for the you-are-here row — context on an empty box,
    noise once you are filtering. */
 function render(qs){const q=(qs||'').trim().toLowerCase();
  const bs=matchBundles(q);
  const vs=(q||!HUB)?matchViews(q):[];
  const showC=FINDS&&!!q;
  const cs=showC?hits:[];
  const showB=HUB&&(bs.length||!q);
  const heads=(showB?1:0)+(vs.length?1:0)+(showC?1:0)>1;
  active=Math.min(active,Math.max(0,bs.length+vs.length+cs.length-1));
  let h='';
  if(showB){
   if(heads)h+=grp('Bundles');
   /* The you-are-here row wears the same name as the rows under it — `@slug`
      where there is one to wear. A standalone page has none, and falls back to
      the header's own wording rather than inventing a ref that addresses
      nothing. */
   if(!q)h+=`<a class="cur" aria-disabled="true"><span>${SELF_SLUG?'@'+esc(SELF_SLUG):esc(IDENT)}</span><span class="sw-where">current</span></a>`;
   if(!SIBLINGS.length)h+='<a class="none"><span>only this bundle is registered — okf registry set &lt;dir&gt; adds more</span></a>';
   else h+=bs.map((b,i)=>{const where=bundleWhere(b);
    return opt(i,{
     attrs:`href="${esc(target(b.path))}" data-path="${esc(b.path)}"`,
     html:`<span>@${esc(b.slug)}${b.default?'<span class="sw-def">default</span>':''}</span>`+
      (where?`<span class="sw-where">${esc(where)}</span>`:'')});}).join('');
  }
  if(vs.length){
   if(heads)h+=grp('Views');
   h+=vs.map((x,i)=>opt(bs.length+i,{
    cls:HUB?' sw-view':'',
    attrs:`data-view="${esc(x.v)}"`,
    html:`<span class="sw-ico">${x.icon}</span><span>${esc(x.label)}${x.v===activeRail()?'<span class="sw-def">current</span>':''}</span>`})).join('');
  }
  if(showC){
   if(heads)h+=grp('Concepts');
   h+=cs.map((c,i)=>opt(bs.length+vs.length+i,{
    cls:' sw-hit',
    attrs:`href="${esc(hitHref(c))}" data-hit="${esc(c.id)}" data-slug="${esc(c.slug==null?'':c.slug)}"`,
    html:hitHtml(c)})).join('');
   /* The cap is reported, never silent: a palette that shows 50 of 214 and says
      nothing has told the reader the answer is complete. */
   if(hitTotal>cs.length&&cs.length)h+=note(`showing ${cs.length} of ${hitTotal} matches — narrow the search`);
   if(!cs.length)h+=note(hitState==='error'?'search is unavailable right now':
    hitState==='done'?'no concepts match':'searching every bundle…');
  }
  if(!h)h='<a class="none"><span>no matches</span></a>';
  list.innerHTML=h;mark();}
 const items=()=>[ ...list.querySelectorAll('a[data-view],a[data-path],a[data-hit]') ];
 function mark(){const its=items();
  its.forEach((a,i)=>a.classList.toggle('active',i===active));
  input.setAttribute('aria-activedescendant',its[active]?its[active].id:'');
  if(its[active])its[active].scrollIntoView({block:'nearest'});}
 /* Unhide before rendering: mark() scrolls the active row into view, and a list
    still display:none measures zero, so the scroll lands somewhere arbitrary
    and takes the first group's header off the top of the box with it. */
 /* `prefill` seeds the box and fires the concept search in the same breath: the
    bridge under the topbar search hands its dead-end query over through this,
    and a reader who has already typed the word must not have to type it twice. */
 function open(prefill){const pq=prefill==null?'':String(prefill);
  discovered();lastFocus=document.activeElement;active=0;input.value=pq;
  hits=[];hitTotal=0;hitTerms=[];hitState='';hitSeq++;clearTimeout(hitTimer);
  ov.hidden=false;if(pq)findLater(pq);render(pq);input.setAttribute('aria-expanded','true');input.focus();}
 function close(){ov.hidden=true;input.setAttribute('aria-expanded','false');if(lastFocus&&lastFocus.focus)lastFocus.focus();}
 /* A view switches in place, so it ignores the new-tab chord — opening this same
    bundle again in a second tab is not what ⌘⏎ was asked for. A bundle is a real
    navigation and honours it. */
 function go(a,newTab){if(!a)return;
  const v=a.dataset.view;if(v){goRail(v);close();return;}
  const id=a.dataset.hit;
  /* A concept in this bundle is already loaded — selecting it in place keeps the
     camera, the filters and the layout the reader built. Only a hit in another
     bundle is worth a page load.
     Empty slug means a standalone server: one bundle, so every hit is this one.
     It reads as '' rather than SELF_SLUG's null because the row simply has no
     slug key, and comparing the two directly sent every standalone hit down the
     page-load branch — the whole index reloaded to reach a node already on
     screen. */
  if(id!==undefined){const t=a.getAttribute('href');
   if(newTab){window.open(t,'_blank');close();return;}
   if(a.dataset.slug===''||a.dataset.slug===SELF_SLUG){close();goToGraph(id);return;}
   location.href=t;return;}
  const p=a.dataset.path;if(!p)return;const t=target(p);
  if(newTab){window.open(t,'_blank');close();}else{location.href=t;}}
 /* The Concepts group is the one that costs a request, so it is debounced and
    sequenced: only the newest answer may land, and a slow one that lost the race
    is dropped rather than overwriting what the reader is looking at now. */
 function findLater(q){clearTimeout(hitTimer);
  const t=q.trim();
  hitSeq++;
  if(!FINDS||!t){hits=[];hitTotal=0;hitTerms=[];hitState='';return;}
  hitState='searching';
  hitTimer=setTimeout(()=>find(t),150);}
 function find(t){const mine=hitSeq;
  fetch(SEARCH_ENDPOINT+'?q='+encodeURIComponent(t))
   .then(r=>r.ok?r.json():Promise.reject(new Error('search '+r.status)))
   .then(d=>{if(mine!==hitSeq)return;
    hits=d.results||[];hitTotal=d.total===undefined?hits.length:d.total;
    hitTerms=t.split(/\s+/).filter(Boolean);hitState='done';render(input.value);})
   .catch(()=>{if(mine!==hitSeq)return;
    hits=[];hitTotal=0;hitTerms=[];hitState='error';render(input.value);});}
 input.addEventListener('input',()=>{active=0;findLater(input.value);render(input.value);});
 input.addEventListener('keydown',e=>{const its=items();
  if(e.key==='ArrowDown'){e.preventDefault();active=Math.min(its.length-1,active+1);}
  else if(e.key==='ArrowUp'){e.preventDefault();active=Math.max(0,active-1);}
  else if(e.key==='Enter'){e.preventDefault();go(its[active],e.metaKey||e.ctrlKey);return;}
  else if(e.key==='Escape'){e.preventDefault();close();return;}
  else return;
  mark();});
 list.addEventListener('click',e=>{const a=e.target.closest('a[data-path],a[data-hit]');if(!a)return;
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return; /* let the browser handle its own new-tab/window conventions */
  e.preventDefault();go(a,false);});
 ov.addEventListener('mousedown',e=>{if(e.target===ov)close();});
 addEventListener('keydown',e=>{
  if(!ov.hidden&&e.key==='Escape'){e.preventDefault();close();return;} /* Esc closes from anywhere, not just the input */
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&(e.key==='k'||e.key==='K')){e.preventDefault();ov.hidden?open():close();}});
 /* OS-aware chord in every hint — and every one of them names only what this
    mode can actually do, since a standalone bundle has no bundle to switch to
    and no second tab to open one in. */
 const chord=isMac?'⌘K':'Ctrl-K';
 /* Every label names the mode's primary job and nothing else. Where the hub
    answers /search that job is finding a concept — you type words, not names —
    and switching bundles becomes the second billing. Where it does not, the job
    is switching bundles. Standalone has neither, so there the view is the job.
    The ⇄ button keeps the bundle wording in every mode: it draws a swap, and a
    control whose tooltip disagrees with its icon teaches the wrong thing. */
 /* FINDS no longer implies HUB: a standalone server answers /search over the one
    bundle it was given, so the copy has to name what is actually on offer rather
    than assume a set is behind it. Four states, because both bits are real. */
 const label=FINDS?(HUB?'Search all bundles':'Search concepts'):HUB?'Switch bundle':'Jump to a view';
 const btnLabel=HUB?'Switch bundle':label;
 input.placeholder=FINDS?(HUB?'search concepts, switch bundle, or a view…':'search concepts, or a view…')
  :HUB?'switch bundle, or type a view…':'jump to a view…';
 input.setAttribute('aria-label',label);
 ov.setAttribute('aria-label',FINDS?label:HUB?'Switch bundle':'Command palette');
 document.getElementById('sw-hint').textContent='↑↓ move · ⏎ open · '+(HUB?(isMac?'⌘⏎':'Ctrl-⏎')+' new tab · ':'')+'Esc close';
 const gh=document.querySelector('.ghint');
 if(gh)gh.textContent+=' · '+chord+(FINDS?' (or the chip in the search box) searches every bundle':HUB?' switches bundle':' jumps to a view');
 /* the ⇄ button is bundle-swap in both icon and meaning, so it stays with the
    bundles — a standalone page reaches the palette by the chord and the hint */
 const btn=document.getElementById('btn-switch');
 if(btn&&HUB){btn.hidden=false;btn.title=btnLabel+' ('+chord+')';btn.setAttribute('aria-label',btnLabel+' ('+chord+')');
  btn.addEventListener('click',()=>{ov.hidden?open():close();});}
 /* the pulse badge (and its hamburger-dot mirror on mobile) exists to get the
    switcher discovered — once the palette has been opened it has done its job,
    so it retires, and stays retired across visits */
 const cnt=document.getElementById('sw-count');
 const dot=document.querySelector('#btn-menu .menudot');
 /* The badge counts bundles, so it stays with the hub: on a standalone page it
    would pulse the number 1 at someone who has nothing to switch to. */
 let swSeen=false;try{swSeen=localStorage.getItem('okf-swseen')==='1';}catch(err){}
 if(HUB&&!swSeen){
  if(cnt){cnt.textContent=String(SIBLINGS.length+1);cnt.hidden=false;}
  if(dot&&SIBLINGS.length)dot.hidden=false;
 }
 function discovered(){if(cnt)cnt.hidden=true;if(dot)dot.hidden=true;try{localStorage.setItem('okf-swseen','1');}catch(err){}}
 openPalette=open;
})();

