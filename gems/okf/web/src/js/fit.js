/* ── fit to screen ── */
// cy.animate({fit:…}) is a no-op in this Cytoscape build, so compute the target
// zoom + pan and animate those (which do work): fits the visible nodes, re-centered.
/* What "everything" spans, for both the fit button and the zoom floor: the
   visible leaves plus the area boxes drawn around them. A compound parent is
   26px of padding wider than its children on every side and carries its label
   above that, so fitting to the children alone crops the boxes and their names
   off the edges. A parent with no visible *leaf* descendant is left out too — it
   collapses to a stale box that would inflate the fit, and leaves are the test
   because a box nests other boxes now. */
function fitBox(){const vis=cy.nodes(':visible');
 const eles=vis.filter(n=>!n.isParent())
  .union(vis.filter(n=>n.isParent()&&n.descendants().some(c=>!c.isParent()&&c.style('display')!=='none')));
 const use=eles.length?eles:cy.nodes();
 return use.length?use.boundingBox():null;}

/* Keep the zoom floor at or below what showing the whole graph needs, so no
   graph can grow past the point where it is reachable. Runs after every layout
   (which is what moves nodes) and after filtering, which can shrink the span
   back — the Math.min against MIN_ZOOM restores the normal floor for a small
   result rather than leaving it stuck at the big graph's. */
function relaxZoom(){const bb=fitBox(),w=cy.width(),h=cy.height();
 if(!bb||!bb.w||!bb.h||!w||!h)return;
 cy.minZoom(Math.min(MIN_ZOOM,Math.min(w/bb.w,h/bb.h)*.6));}
// The boot layout runs inside the cytoscape() constructor, so its layoutstop is
// already gone by the time this binds — relax once here for the graph on screen,
// and let the handler take every layout after it.
cy.on('layoutstop',relaxZoom);relaxZoom();

/* A fit reads the container's own width to compute the zoom, so fitting a hidden
   0×0 canvas clamps straight to minZoom — and the graph then returns from another
   view as a few dots in the corner. The boot fit (setTimeout after load, below)
   is the caller that reaches this hidden: leave the graph inside its 400ms window
   and it lands on nothing. Skip the fit when the canvas has no size — the graph
   keeps its last good zoom across the round trip. */
export function fitGraph(){if(!cyEl.clientWidth||!cyEl.clientHeight)return;relaxZoom();const bb=fitBox();if(!bb)return;
 /* padding scales with the canvas — 60px is right on a desktop but eats a third
    of a phone's width */
 const w=cy.width(),h=cy.height(),pad=Math.min(60,Math.max(16,Math.round(w*.06)));
 const z=Math.max(cy.minZoom(),Math.min(cy.maxZoom(),Math.min((w-2*pad)/bb.w,(h-2*pad)/bb.h)));
 cy.stop();cy.animate({zoom:z,pan:{x:w/2-z*(bb.x1+bb.w/2),y:h/2-z*(bb.y1+bb.h/2)}},{duration:450,easing:'ease-in-out-cubic'});}
document.getElementById('btn-fit').onclick=fitGraph;

