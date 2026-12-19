/* ── the search bridge: the topbar box, told to stop pretending ──────────────
   The box and the palette look alike and mean different things — the box
   filters what is on screen, the palette finds across every bundle a hub hosts
   — and the box carried neither fact. It said "search concepts…", emptied the
   graph in silence when nothing matched, and never mentioned the palette. A
   reader whose word lived in another bundle got a blank canvas and no exit.

   Three additions, all inside the box:

     the chip   names the palette where the disappointment happens, and opens it
     the count  makes an empty result a number that reached zero, not a view
                that went blank — the difference between "nothing here" and
                "something broke"
     the panel  on zero, says which bundle and which query came up empty, and
                offers the way on (a hub) or the way back (anywhere else)

   Counts come from two directions because the views do. The graph has already
   decided by the time `applyGraphFilter` returns, so its count is read live off
   Cytoscape with that function's own skip predicate. The catalog and the tree
   resolve asynchronously, so they report from inside their own render — asking
   them would read whatever the last fetch happened to leave behind.

   The bridge fires rarely, and that is fine: the box's MiniSearch reaches full
   bodies wherever the page holds them, so most real words match *something*
   locally. It is the dead-end case that needs an exit, not the common one. ── */
var bridge=null;
/* Hoisted `function`s called from applyGraphFilter and renderTree, which are
   defined far above this and could run before it — both guard on `bridge`. */
function bridgeSync(){if(bridge)bridge.sync();}
function bridgeReport(v,shown,total){if(bridge)bridge.report(v,shown,total);}
(function(){
 const label=document.querySelector('#search-wrap .search');
 const cntEl=document.getElementById('s-cnt'),chip=document.getElementById('s-cmdk'),panel=document.getElementById('s-bridge');
 if(!label||!cntEl||!chip||!panel)return;
 const msgEl=panel.querySelector('.sb-msg'),goBtn=document.getElementById('sb-go'),clearBtn=document.getElementById('sb-clear');
 const isMac=/Mac|iP/.test(navigator.platform||'');
 const chord=isMac?'⌘K':'Ctrl-K';
 chip.textContent=chord;
 /* Only a hub can answer about every bundle, so only there is there anywhere to
    escalate to. Everywhere else the panel still earns its place: it names the
    dead end the blank canvas used to leave unexplained. */
 const FINDS=SEARCH_ENDPOINT!==null;
 const chipLbl=(FINDS?'Search every bundle':'Open the command palette')+' ('+chord+')';
 chip.title=chipLbl;chip.setAttribute('aria-label',chipLbl);
 goBtn.hidden=!FINDS;
 /* The bundle's own name, as the topbar already says it — the ident's first
    child is the name, before the concepts/links muted span. */
 const identEl=document.querySelector('#topbar .ident');
 const IDENT=identEl&&identEl.firstChild?identEl.firstChild.textContent.trim():(BUNDLE||'this bundle');

 const last={};
 /* The same skip predicate applyGraphFilter uses — parents, folder nodes and
    map nodes are furniture, not concepts, and counting them would make the
    denominator disagree with the graph the reader is looking at. */
 function graphCounts(){let shown=0,total=0;
  cy.nodes().forEach(n=>{if(n.isParent()||n.hasClass('dir')||n.hasClass('ix'))return;
   total++;if(n.style('display')!=='none')shown++;});
  return [ shown,total ];}
 function sync(){
  /* SEARCH_PH is the table of which views have a box at all; of those, tags
     counts nothing (its cloud is not a list of concepts), so it is named out. */
  const counted=SEARCH_PH[view]!==undefined&&view!=='tags';
  const qs=(q[view]||'').trim();
  let shown=null,total=null;
  if(counted){const c=view==='graph'?graphCounts():last[view];if(c){shown=c[0];total=c[1];}}
  const showCnt=counted&&!!qs&&shown!==null;
  cntEl.hidden=!showCnt;if(showCnt)cntEl.textContent=shown+'/'+total;
  label.classList.toggle('has-cnt',showCnt);
  const zero=showCnt&&shown===0;
  if(zero)msgEl.innerHTML='No matches in <b>'+esc(IDENT)+'</b> for “'+esc(qs)+'”';
  panel.hidden=!zero;}
 bridge={sync:sync,report:function(v,shown,total){last[v]=[ shown,total ];if(v===view)sync();}};

 function clearBox(){searchInput.value='';q[view]='';applySearch();sync();}
 function toPalette(){const qs=(q[view]||'').trim();panel.hidden=true;if(openPalette)openPalette(qs);}
 /* A chip inside a <label> hands its click's focus to the input, which would
    fight the palette for the cursor — swallow the mousedown, keep the click. */
 chip.addEventListener('mousedown',e=>e.preventDefault());
 chip.addEventListener('click',e=>{e.preventDefault();if(openPalette)openPalette();});
 panel.addEventListener('mousedown',e=>e.preventDefault());
 goBtn.addEventListener('click',e=>{e.preventDefault();toPalette();});
 clearBtn.addEventListener('click',e=>{e.preventDefault();clearBox();searchInput.focus();});
 searchInput.addEventListener('keydown',e=>{
  if(panel.hidden)return;
  if(e.key==='Enter'&&FINDS){e.preventDefault();toPalette();}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clearBox();}});
 /* The views that report nothing, and the emptied box, both land here. */
 searchInput.addEventListener('input',sync);
 /* The palette hands focus back when it closes. If the query is still a dead
    end, the offer comes back with it rather than leaving the box silent again. */
 const ov=document.getElementById('sw');
 if(ov&&window.MutationObserver)new MutationObserver(()=>{if(ov.hidden)sync();}).observe(ov,{attributes:true,attributeFilter:[ 'hidden' ]});
 sync();
})();

