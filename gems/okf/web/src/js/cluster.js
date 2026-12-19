/* ── cluster by directory (nested compound parent nodes) ── */
/* A cluster is a directory of concepts, and the boxes nest as the directories
   do. `clusterDepth` is how many levels down that nesting goes: at 1 the view
   is exactly the flat one this mode always drew (one box per first segment),
   at the bundle's maximum every concept sits in a box for its own directory.
   Both are mode state — turning clustering off has to undo them together, or
   the boxes leak into the plain graph. */
let clustered=false,clusterDepth=1;const btnCluster=document.getElementById('btn-cluster');
/* Which leaves the last cluster layout actually placed. The layout runs over the
   visible subset (see clusterLayout), so this is what tells a *loosened* filter
   apart from a tightened one: a node that comes back but is not in here has
   never been tiled. null while unclustered. */
let clusterLaid=null;
const depthSel=document.getElementById('cluster-depth'),depthWrap=document.getElementById('cluster-depth-wrap');
const BOX='box::';
/* `dir::` is taken — file-tree mode's folder nodes wear it — so the boxes get a
   prefix of their own rather than a shade of meaning on a shared one. */
const maxDirDepth=Math.max(1,...NODES.map(n=>dirDepth(dirOf(n.id))));
depthSel.innerHTML=Array.from({length:maxDirDepth},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');
depthSel.value=String(clusterDepth);
/* Every box a depth calls for: each concept's directory truncated to N, plus
   every ancestor of that — so an intermediate directory holding no concepts
   directly still gets a box for its sub-boxes to sit in. The root box is added
   only when concepts live at the root, and never nests another one: it holds
   direct-root concepts and nothing else, which is what it always did.
   Shallowest first, because cy.add() reads the array in order and a compound
   child cannot name a parent that has not been added yet. */
function boxesAt(depth){const set=new Set();
 NODES.forEach(n=>{const d=dirOf(n.id);if(d==='.'){set.add('.');return;}
  let t=dirTrunc(d,depth);while(t){set.add(t);t=dirParent(t);}});
 return [...set].sort((a,b)=>dirDepth(a)-dirDepth(b)||(a<b?-1:a>b?1:0));}
/* `grabbable:false, pannable:true` is what keeps a box scenery rather than a
   handle — the pair, not either alone: ungrabbable stops the box moving, but the
   node still swallows the drag, and it is `pannable` that hands the gesture to
   the canvas the way empty background does. A cluster's
   empty interior is the largest drag target on the canvas, so while it grabbed
   the compound node, dragging to look around dragged the *directory* — and the
   bigger the cluster, the less of the view was pannable. Leaves stay grabbable:
   moving a concept is a real gesture, moving its folder is not. */
function addBoxes(){
 cy.add(boxesAt(clusterDepth).map(d=>{const data={id:BOX+d,label:dirLabel(d)};
  const p=d==='.'?null:dirParent(d);if(p)data.parent=BOX+p;
  return {group:'nodes',data:data,grabbable:false,pannable:true};}));
 setBoxHandles();
 cy.batch(()=>NODES.forEach(n=>{const e=cy.getElementById(n.id);
  if(e.length)e.move({parent:BOX+dirTrunc(dirOf(n.id),clusterDepth)});}));}
/* Alt hands a box back its handle. The two gestures are split by frequency, not
   by preference: looking around is constant and stays unmodified, tidying a box
   is occasional and takes the modifier. Alt rather than Ctrl because on macOS
   Ctrl+mousedown is the system secondary click, and a modifier that opens a
   context menu instead of dragging is not a modifier.

   `blur` is not defensive clutter — a keyup that lands on another window never
   reaches us, so without it the boxes would still be handles when the reader
   comes back and every drag would move the wrong thing. */
let altHeld=false;
function setBoxHandles(){cy.nodes(':parent').forEach(n=>{
 if(altHeld){n.grabify();n.unpanify();}else{n.ungrabify();n.panify();}});}
addEventListener('keydown',e=>{if(e.key==='Alt'&&!altHeld){altHeld=true;setBoxHandles();}});
addEventListener('keyup',e=>{if(e.key==='Alt'&&altHeld){altHeld=false;setBoxHandles();}});
addEventListener('blur',()=>{if(altHeld){altHeld=false;setBoxHandles();}});
/* Unparent first, then take the boxes out as one collection — removing a nested
   parent while its children still point at it is how a teardown leaves orphans. */
function removeBoxes(){cy.batch(()=>{
 NODES.forEach(n=>{const e=cy.getElementById(n.id);if(e.length&&e.isChild())e.move({parent:null});});
 cy.nodes().filter(n=>n.id().indexOf(BOX)===0).remove();});}
/* cose treats compounds as an afterthought — nodes with no links drift to
   opposite corners of a huge half-empty box, and the boxes themselves sprawl —
   so grouped views needed hand-tidying every time. fcose is the engine built
   for compound graphs: tiling packs the loose nodes inside each area into neat
   rows, compound gravity keeps every box tight, and label-aware sizing stops
   captions from overlapping. Clustering therefore always uses it, with cose
   kept only for when the CDN is unreachable (a saved render opened offline
   still groups, just less prettily). */
/* Laid out over the *visible* elements only. Not a nicety: fcose measures every
   node it is handed, and a nested compound graph whose nodes went `display:none`
   mid-run threw on a label it could no longer measure — reachable by typing a
   term that matches nothing while the tiling animation is still going. Handing
   it the visible subset also happens to be the right answer, since a hidden
   concept has no business influencing where the visible ones land. Nothing
   visible means nothing to lay out. */
function clusterLayout(){ensureLayout('fcose').then(ok=>{if(!clustered)return;
 const eles=cy.elements(':visible');
 /* Recorded before the early return, not after: "nothing was visible" and
    "nothing has been laid out" are the same fact, and the empty set is what
    makes clearing that filter re-tile everything rather than nothing. */
 clusterLaid=new Set(eles.nodes().filter(n=>!n.isParent()).map(n=>n.id()));
 if(!eles.nodes().nonempty())return;
 cy.layout(ok?{name:'fcose',eles:eles,quality:'proof',animate:animateMode(),padding:40,nodeRepulsion:6500,idealEdgeLength:90,
   nodeSeparation:100,nestingFactor:.1,gravityCompound:1.5,tile:true,tilingPaddingVertical:14,
   tilingPaddingHorizontal:14,packComponents:true,nodeDimensionsIncludeLabels:true}
  :{name:'cose',eles:eles,animate:animateMode(),padding:40,nodeRepulsion:8000,idealEdgeLength:70,nodeOverlap:24,nestingFactor:1.2,gravity:.7}).run();});}
function setClustered(on){if(on===clustered)return;if(on&&treeMode)setTree(false);
 clustered=on;btnCluster.setAttribute('aria-pressed',String(on));layoutSel.disabled=on;
 /* A flat bundle has one level and therefore no choice to offer — the control
    stays away rather than presenting a select with a single option. */
 depthWrap.hidden=!(on&&maxDirDepth>1);
 clusterLaid=null;
 if(on){
  addBoxes();
  /* A box is made for every directory; if a search or filter was already
     narrowing the graph, the ones it emptied would cluster as phantom boxes.
     Re-apply the filter now — before the layout tiles them — so empty boxes
     never get drawn. (Filtering while already clustered runs applyGraphFilter
     on its own.) */
  applyGraphFilter();
  clusterLayout();
 }else{
  removeBoxes();
  runLayout(layoutSel.value);}}
btnCluster.onclick=()=>setClustered(!clustered);
/* Changing depth rebuilds rather than re-parents: the box *set* changes with it
   (depth 2 adds boxes depth 1 never had), so tearing down and building again is
   both simpler and the only version with one code path to get right. */
depthSel.onchange=()=>{clusterDepth=+depthSel.value;if(!clustered)return;
 removeBoxes();addBoxes();applyGraphFilter();clusterLayout();};

