/* ── the first layout runs on the strongest links only ──
   The boot layout is the wait on a big bundle, and it is the *edges* that make
   it one. Measured on 414 concepts / 1829 links: cose takes 6.25s, of which
   about 2.1s is the nodes and the rest is edges, near enough linearly.

   Hiding edges does not help — it was the first thing tried, and it bought 0.5%,
   because the layout runs over hidden elements just the same (it does help the
   *paint*: a pan frame goes 20.7ms → 11.8ms, which is why the link layer still
   hides rather than removes — an edge it took away has to come straight back
   when a concept is selected). Removing them before the layout is what pays:
   6.25s → 3.29s at half the edges.

   So the first layout gets `EDGE_CUT[i]===0` — each concept's single strongest
   link, per OKF::Bundle::Skeleton. That set is chosen rather than sampled, and
   the property that makes it usable is that it *touches every linked concept*,
   so nothing is left unplaced and the arrangement is a real one rather than a
   sketch to be redone. The rest arrive on the next frame and no layout re-runs,
   so nothing on screen moves — the reader sees the graph sooner and then sees
   more lines in it, never a jump.

   Only above BOOT_MIN_EDGES, where the saving is worth the extra path at all:
   at 800 edges the edge share of the layout is under a second. */
const BOOT_MIN_EDGES=800;
/* Each edge carries its own cut, so the `spine` link setting is a comparison on
   data the edge already holds rather than a lookup keyed on endpoints. Same
   number, two readers: this split, and linkShown(). */
const cutAt=(i)=>(EDGE_CUT&&EDGE_CUT.length===EDGES.length?EDGE_CUT[i]:0);
const edgeEls=EDGES.map((e,i)=>({data:{source:e.source,target:e.target,cut:cutAt(i)}}));
const bootSplit=(()=>{
 if(!EDGE_CUT||EDGE_CUT.length!==EDGES.length||EDGES.length<=BOOT_MIN_EDGES)return {first:edgeEls,rest:[]};
 const first=[],rest=[];
 edgeEls.forEach(el=>(el.data.cut===0?first:rest).push(el));
 return {first:first,rest:rest};})();
const cy=cytoscape({container:document.getElementById('cy'),minZoom:MIN_ZOOM,maxZoom:1.6,wheelSensitivity:.2,
 elements:[...NODES.map(n=>({data:{id:n.id,title:n.title,c:color[typeOf[n.id]||'Untyped']||'#64748b',sz:szOf(n.id)}})),...bootSplit.first],
 style:styleSheet(),layout:{name:'<%= @layout %>',animate:false,nodeRepulsion:9000,idealEdgeLength:170,padding:40,nodeOverlap:24,avoidOverlap:true,spacingFactor:1.2,nodeDimensionsIncludeLabels:true}});
/* Next frame, not next tick: the boot layout finished inside the constructor
   above (animate:false), so the only thing still owed is a paint, and yielding
   one frame is what buys the reader the early picture this whole split is for. */
if(bootSplit.rest.length)requestAnimationFrame(()=>{
 cy.batch(()=>cy.add(bootSplit.rest.map(el=>({group:'edges',data:el.data}))));
 /* The late edges arrive after applyGraphFilter may already have run once, so
    they would come back unfiltered — and under a narrowed link layer, visible. */
 applyGraphFilter();});
function applyCyTheme(){cy.style(styleSheet());}
/* Debounced so the panel width transition (--side-w, .22s) fires cy.resize()
   once after it settles instead of on every frame — avoids canvas flicker. */
let cyResizeTimer;
new ResizeObserver(()=>{clearTimeout(cyResizeTimer);cyResizeTimer=setTimeout(()=>{cy.resize();relaxZoom();},240);}).observe(document.getElementById('cy'));
const cyEl=document.getElementById('cy');
cy.on('mouseover','node',()=>cyEl.style.cursor='pointer');
cy.on('mouseout','node',()=>cyEl.style.cursor='');

