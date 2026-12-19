/* ── concept preview (touch): how a phone inspects a dot ─────────────────────
   The desktop inspector is a column beside the graph. On a touch-sized viewport
   the same panel is the *whole* viewport (grid-template-columns:0 1fr), so a tap
   on a node measured #stage at width 0 and the graph was simply gone — read,
   close, tap the next dot, repeat. There is no exploring in that loop.

   So on this branch a tap never opens #side. It fills the card instead: the head
   (type · title · description · link counts) rides at the bottom of a graph that
   keeps every pixel and stays pannable, zoomable and tappable. Drag it up for
   the neighbourhood lists and the body; tap a row in one and the card's contents
   swap in place while the camera walks to the new node. Three snaps — dragged,
   flicked, tapped or arrowed.

   One seam with the rest of the page, and it stays this narrow on purpose: the
   card registers as the inspector's stand-in (setStandIn, inspector.js), and
   while it is active the inspector's doors hand their calls to it.
   · openPanel() returns false. select(), showDir() and showLog() already come
     here rather than to the panel, so this is the backstop: whatever else
     reaches show() leaves data-side "hidden", the grid `1fr 0px` and #stage
     with the screen.
   · select() reaches the card rather than the panel: cy's tap handler,
     goToGraph, the hash deep-link and the palette all arrive through the same
     door.
   · centerOn() aims at a band rather than the centre — cy.center() would park
     the selected node underneath the card describing it.
   · setSide() is pinned to "hidden", so `\` cannot raise an inspector that
     show() never fills.
   · showDir() and showLog() fill the card, for the reason fillDir gives. ── */
import { BUNDLE, byId, typeOf, color, outL, inL, root } from "./payload.js";
import { esc } from "./lib/html.js";
import { renderMarkdown } from "./mermaid.js";
import { getIndex, listingHtml } from "./map-payload.js";
import { freshLogs } from "./log-payload.js";
import { setStandIn } from "./inspector.js";
import { cy, dgv, relList, select, getNodeMeta, renderMeta, getNodeBody, countCenter, focusNode } from "okf:core";
(function(){
 const card=document.getElementById('preview'),grip=document.getElementById('pv-grip'),
       head=document.getElementById('pv-head'),body=document.getElementById('pv-body'),
       headIn=document.getElementById('pv-head-in'),bodyIn=document.getElementById('pv-body-in'),
       app=document.getElementById('app'),bar=document.getElementById('topbar');
 /* identical to the CSS branch — one decision, written twice because neither
    language can read the other */
 const MOBILE_MQ=matchMedia('(max-width:768px),(max-width:1024px) and (orientation:portrait)');
 const isTouch=()=>MOBILE_MQ.matches;
 const SNAPS=[ 'peek','half','full' ];
 /* the card hangs off the bottom of the topbar, and the bar is not the same
    height on every branch — measure it rather than carry a constant that a
    padding change would quietly falsify, and hand the CSS the same number */
 let TOPBAR=56;
 function measure(){TOPBAR=Math.round(bar.getBoundingClientRect().height);
  root.style.setProperty('--pv-top',TOPBAR+'px');}
 measure();
 const fullH=()=>Math.max(220,innerHeight-TOPBAR);
 function snapH(s){const vh=innerHeight;
  if(s==='half')return Math.round(vh*.62);
  if(s==='full')return fullH();
  return Math.min(fullH(),Math.max(150,Math.round(vh*.34)));}
 const yFor=h=>Math.max(0,fullH()-h);
 let snap='peek', up=false, shown=null, bodyLoaded=null, aimed=null;

 /* ---- snap + visibility ------------------------------------------------- */
 function apply(h){card.style.transform='translateY('+yFor(h)+'px)';}
 function setSnap(s,quiet){snap=s;card.setAttribute('data-snap',s);
  grip.setAttribute('aria-valuenow',String(SNAPS.indexOf(s)+1));grip.setAttribute('aria-valuetext',s);
  apply(snapH(s));
  if(s!=='peek')loadBody();
  if(!quiet)panToBand();}
 /* Shown and hidden with no frame in between: no rAF dance to give a slide
    something to slide from, and no timer waiting for one to finish. The class
    comes off before the hiding transform goes on, so the card takes exactly one
    transform value for the whole time it is on screen — which is the only
    external evidence that nothing animates. */
 function raise(){if(up)return;up=true;card.classList.add('up');card.setAttribute('aria-hidden','false');
  app.classList.add('preview-up');
  setSnap('peek',true);
  if(aimed)panToBand(aimed);}
 function close(){if(!up)return;up=false;card.classList.remove('dragging');
  card.classList.remove('up');card.style.transform='translateY(100%)';
  card.setAttribute('aria-hidden','true');
  app.classList.remove('preview-up');
  shown=null;aimed=null;
  try{cy.elements().removeClass('dim hl');}catch(e){}
  try{if(location.hash)history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
 document.getElementById('pv-x').addEventListener('click',close);

 /* ---- content ----------------------------------------------------------- */
 /* Every string here goes through esc(); the only innerHTML that is not escaped
    is the markdown body, and that one goes through renderMarkdown — i.e.
    DOMPurify.sanitize(marked.parse(...)) — like every other body on the page. A
    second render path that skipped either defense would reopen the hole the
    template closed once, which is why mobile-preview.spec.js runs the hostile
    bundle's payloads through this card too. */
 function fill(id){const n=byId[id];if(!n)return false;
  const ty=typeOf[id]||'Untyped', c=color[ty]||'#64748b';
  const out=(outL[id]||[]).length, inn=(inL[id]||[]).length;
  shown=id;bodyLoaded=null;body.scrollTop=0;
  headIn.innerHTML='<span class="type"><span class="dot" style="background:'+esc(c)+'"></span>'+esc(ty)+'</span>'+
   '<h2 class="pv-title">'+esc(n.title||id)+'</h2>'+
   '<p class="pv-desc loading" id="pv-desc">loading…</p>'+
   '<p class="pv-meta">'+out+' link'+(out===1?'':'s')+' out · '+inn+' in</p>';
  bodyIn.innerHTML=relList('Links to',outL[id]||[])+relList('Linked from',inL[id]||[])+'<div class="body" id="pv-md"></div>';
  bodyIn.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>select(a.getAttribute('data-go')));
  getNodeMeta(id).then(m=>{const d=document.getElementById('pv-desc');
   if(d&&shown===id){renderMeta(d,m);d.classList.remove('loading');}}).catch(()=>{});
  if(snap!=='peek')loadBody();
  return true;}
 /* lazy: the body is markdown nobody can see at peek, and on a phone peek is the
    state the card spends most of its life in */
 function loadBody(){const id=shown;if(!id||bodyLoaded===id)return;bodyLoaded=id;
  const el=document.getElementById('pv-md');if(!el)return;
  el.innerHTML='<span class="loading">loading…</span>';
  getNodeBody(id).then(md=>{if(el.isConnected&&shown===id)renderMarkdown(el,md);}).catch(()=>{});}
 /* The authored layer needs its own filler for the same reason concepts do:
    showDir and showLog write into #side-body, and on this branch that is a panel
    nobody can see — so a folder in tree mode, an area box in cluster mode and an
    index node all did nothing visible at all. Not a crash, which is exactly why
    it survived: the tap looked ignored. */
 function fillHead(kind,title,meta){shown=null;bodyLoaded=null;body.scrollTop=0;
  headIn.innerHTML='<span class="type">'+esc(kind)+'</span>'+
   '<h2 class="pv-title">'+esc(title)+'</h2>'+
   '<p class="pv-meta">'+esc(meta)+'</p>';
  bodyIn.innerHTML='<div class="body" id="pv-md"></div>';
  return document.getElementById('pv-md');}
 function fillDir(dir){getIndex().then(function(dirs){const d=dirs.find(x=>x.dir===dir);if(!d)return;
  const byType=Object.entries(d.types||{}).map(([t,n])=>(t||'Untyped')+' '+n).join(' · ');
  const el=fillHead(d.present?'index.md':'no index.md · synthesized',
   d.dir==='.'?BUNDLE:d.dir+'/',
   d.count+' concept'+(d.count===1?'':'s')+(byType?' · '+byType:''));
  if(d.present)renderMarkdown(el,d.body||'');else el.innerHTML=listingHtml(d.listing);
  bodyIn.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>select(a.getAttribute('data-go')));
  raise();}).catch(function(){});}
 function fillLog(path){freshLogs().then(function(logs){const l=logs.find(x=>x.path===path);if(!l)return;
  renderMarkdown(fillHead('update log · §9',path,'the §9 history'),l.content||'');
  raise();}).catch(function(){});}

 /* ---- the camera -------------------------------------------------------- */
 /* cy.center() puts the node in the middle of the canvas, which here is behind
    the card describing it. Aim at the middle of the *visible band* instead — the
    strip between the top of the canvas and the card's edge — and skip the move
    outright when the card leaves no band worth aiming at. The bump into
    centerCommits is the same counter centerOn uses: a band-pan is a committed
    camera move like any other, and one-move-per-selection is the invariant
    camera-races.spec.js pins (at a desktop width, where this branch is off). */
 function panToBand(ele){
  if(!up||!isTouch())return;
  const e=ele||(shown?cy.getElementById(shown):null);
  if(!e||!e.length)return;
  const r=cy.container().getBoundingClientRect();
  const top=innerHeight-snapH(snap);
  const band=Math.min(r.bottom,top)-r.top;
  if(band<140)return; /* at full there is nothing to see; do not jerk the view */
  const rp=e.renderedPosition(), p=cy.pan();
  const dx=r.width/2-rp.x, dy=band/2-rp.y;
  if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
  cy.stop();countCenter();
  cy.animate({pan:{x:p.x+dx,y:p.y+dy},duration:420,easing:'ease-in-out-cubic'});}

 /* ---- gestures ---------------------------------------------------------- */
 /* One pointer stream for the grip and the head. A short, still press is a tap
    (peek↔half); anything longer follows the finger and lands on the nearest
    snap, one step further when it was flicked. Below peek a downward flick means
    "go away", which is the gesture people already have. */
 let drag=null;
 function down(e){if(!up||e.target.closest('button,a'))return;
  drag={y0:e.clientY,h0:snapH(snap),h:snapH(snap),ly:e.clientY,lt:performance.now(),v:0,moved:0,t0:performance.now()};
  card.classList.add('dragging');
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch(err){}
  addEventListener('pointermove',move);addEventListener('pointerup',upEv);addEventListener('pointercancel',upEv);}
 function move(e){if(!drag)return;
  const dy=e.clientY-drag.y0;drag.moved=Math.max(drag.moved,Math.abs(dy));
  const now=performance.now(),dt=now-drag.lt;
  if(dt>0){drag.v=(e.clientY-drag.ly)/dt;drag.ly=e.clientY;drag.lt=now;}
  drag.h=Math.min(fullH(),Math.max(20,drag.h0-dy));apply(drag.h);}
 function upEv(){if(!drag)return;const d=drag;drag=null;
  removeEventListener('pointermove',move);removeEventListener('pointerup',upEv);removeEventListener('pointercancel',upEv);
  card.classList.remove('dragging');
  if(d.moved<8&&performance.now()-d.t0<500){setSnap(snap==='peek'?'half':'peek');return;}
  let i=0,best=Infinity;
  SNAPS.forEach((s,k)=>{const g=Math.abs(snapH(s)-d.h);if(g<best){best=g;i=k;}});
  /* 0.9 px/ms is where a flick stops being a drag. Measured lower (0.55), a
     deliberate ~150ms pull already read as a flick and overshot its target by a
     whole snap — the difference between a card you place and one that argues. */
  if(d.v>.9)i--;else if(d.v<-.9)i++;
  if(i<0||d.h<snapH('peek')*.55){close();return;}
  setSnap(SNAPS[Math.min(SNAPS.length-1,i)]);}
 grip.addEventListener('pointerdown',down);head.addEventListener('pointerdown',down);
 grip.addEventListener('keydown',e=>{const i=SNAPS.indexOf(snap);
  if(e.key==='ArrowUp'){e.preventDefault();setSnap(SNAPS[Math.min(2,i+1)]);}
  else if(e.key==='ArrowDown'){e.preventDefault();if(i===0)close();else setSnap(SNAPS[i-1]);}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();setSnap(snap==='peek'?'half':'peek');}});
 /* Esc closes what is on top, and the card is the bottom-most thing it can
    reach — it is not modal, so every overlay above it answers first. That holds
    because this listener is registered before keyboard.js's, which closes the
    shortcut sheet and the diagram on the same key: in the other order the card
    would find the overlay already gone and close too. So the sheet and the
    switcher are read from the DOM here, not imported from keyboard.js, which an
    import would run first. */
 const kbSheet=document.getElementById('kb'),swDialog=document.getElementById('sw');
 const covered=()=>!dgv.hidden||!kbSheet.hidden||(swDialog&&!swDialog.hidden)||
  document.getElementById('ws').classList.contains('open')||
  document.getElementById('filters').classList.contains('open');
 addEventListener('keydown',e=>{if(up&&e.key==='Escape'&&!covered())close();});
 /* a rotation, or a phone's address bar sliding away, changes what the snaps mean */
 addEventListener('resize',()=>{measure();if(up)apply(snapH(snap));});
 MOBILE_MQ.addListener&&MOBILE_MQ.addListener(()=>{if(!isTouch())close();});

 /* ---- the seams --------------------------------------------------------- */
 /* The card is the inspector's stand-in while isTouch() holds (inspector.js
    reads it at every call). centerOn's ele is remembered, because a folder tap
    centres before its index has been fetched — the card raises afterwards and
    re-aims at the band it now leaves. */
 setStandIn({active:isTouch,
  centerOn(ele){aimed=ele;panToBand(ele);},
  showDir:fillDir, showLog:fillLog,
  select(id){
   const ele=cy.getElementById(id);if(!ele||!ele.length)return;
   if(!fill(id))return;
   /* raise first: the card is already at its snap by the time focusNode pans, so
      the band is measured once and the camera moves once */
   raise();
   focusNode(ele,false);
   try{if(decodeURIComponent((location.hash||'').slice(1))!==id)location.hash=encodeURIComponent(id);}catch(e){}}});
 /* A bare-canvas tap deliberately does NOT dismiss the card. It used to, on the
    reasoning that the gesture means "never mind" — but the dots are small, the
    misses constant, and the card kept closing by accident, which is what made
    the *next* dot replay the whole entrance. Exploring turned into a slideshow.
    (It also explains why a tablet felt fine and a phone did not: the same code,
    with dots far enough apart that the miss rarely fired.) The card is a preview
    of the last dot you touched, so it survives a miss and swaps in place on a
    hit; dismissing stays explicit — ✕, swipe down, or Esc. */
})();

