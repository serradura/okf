/* ── the authored layer, drawn ──
   The §8 map used to be visible only inside file-tree mode, where a folder node
   stood in for a directory's index.md. It is a layer of its own now: switch it
   on under any layout and each `index.md` becomes a node, edged to the concepts
   it maps and to the child maps beneath it. Cluster and tree mode still work —
   tree already draws folders, so it disables the toggle rather than doubling it.

   These nodes are *drawn, never modelled*. index.md is reserved (it is not a
   concept), and the page must not be the place that quietly decides otherwise:
   they are built from /index straight onto the canvas, so NODES, /catalog and
   the type and tag indexes never learn they exist. */
const IX='ix::';
let ixNodes=false,IXROWS=[],ixSeq=0;
const btnIx=document.getElementById('btn-ix');
/* `relayout:false` says a caller owns the layout and is about to run its own —
   without it the teardown's layout and file-tree mode's breadthfirst raced over
   the same canvas, and the tree landed wrong until it was clicked again. The
   ticket covers the other direction: the add is async, so a toggle flipped or a
   mode entered while /index is in flight has to cancel the landing. */
function setIxNodes(on,relayout){if(on===ixNodes)return Promise.resolve();
 ixNodes=on;btnIx.setAttribute('aria-pressed',String(on));
 const seq=++ixSeq;
 if(!on){IXROWS=[];cy.batch(()=>{cy.edges('.ixe').remove();cy.nodes('.ix').remove();});
  if(relayout!==false)runLayout(layoutSel.value);return Promise.resolve();}
 return getIndex().then(dirs=>{if(seq!==ixSeq||!ixNodes||treeMode)return;IXROWS=dirs||[];
  cy.batch(()=>{
   IXROWS.forEach(d=>{const syn=!!d.synthesized;
    cy.add({group:'nodes',classes:'ix'+(syn?' ix-syn':''),
     data:{id:IX+d.dir,dir:d.dir,title:d.dir==='.'?BUNDLE:d.dir.split('/').pop()+'/',
      c:cvar(syn?'--faint':'--accent'),sz:d.dir==='.'?30:22}});});
   /* map → the maps below it, and map → each concept it lists. A listing entry
      whose node is missing is skipped rather than conjuring a dangling edge. */
   IXROWS.forEach(d=>(d.subdirs||[]).forEach(sub=>{
    if(cy.getElementById(IX+sub).length)
     cy.add({group:'edges',classes:'ixe',data:{id:'ixe::'+d.dir+'>'+sub,source:IX+d.dir,target:IX+sub}});}));
   IXROWS.forEach(d=>(d.listing||[]).forEach(it=>{
    if(cy.getElementById(it.id).length)
     cy.add({group:'edges',classes:'ixe'+(d.synthesized?' ixe-syn':''),data:{id:'ixe::n::'+d.dir+'::'+it.id,source:IX+d.dir,target:it.id}});}));
  });
  applyGraphFilter();runLayout(layoutSel.value);});}
btnIx.onclick=()=>setIxNodes(!ixNodes);
/* A map whose concepts are all filtered away has nothing left to point at, so it
   leaves with them — the same rule that keeps emptied area boxes off the canvas.
   Deepest first, because a parent map survives on a surviving child. */
function ixVisibility(){if(!ixNodes||!IXROWS.length)return;
 const depth=d=>d==='.'?0:d.split('/').length;
 const rows=IXROWS.slice().sort((a,b)=>depth(b.dir)-depth(a.dir));
 const on={};
 rows.forEach(d=>{
  const anyConcept=(d.listing||[]).some(it=>{const n=cy.getElementById(it.id);return n.length&&n.style('display')!=='none';});
  const anyChild=(d.subdirs||[]).some(sub=>on[sub]);
  on[d.dir]=anyConcept||anyChild;});
 rows.forEach(d=>{const n=cy.getElementById(IX+d.dir);if(n.length)n.style('display',on[d.dir]?'element':'none');});}
/* A reserved file's "Open in graph": switch to the file tree, select its
   folder node, and put the directory's map in the inspector. */
function openMapInGraph(dir){setView('graph');showDir(dir);
 /* Already in file-tree mode: that view *is* the map, so focus its folder node
    and keep the neighbourhood emphasis the mode is for. */
 if(treeMode){requestAnimationFrame(()=>focusNode(cy.getElementById(DIR+(dir==='.'?'':dir)),true));return;}
 /* Otherwise switch the *layer* on rather than the mode: the reader asked to see
    this map in the graph, not to be handed a different graph. The layout they
    chose survives, and the map is emphasised exactly as a concept would be. */
 setIxNodes(true).then(()=>focusNode(cy.getElementById(IX+dir),true));}

