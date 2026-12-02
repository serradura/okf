/* ── the link layer: how many arrows to draw ─────────────────────────────────
   A dense bundle is unreadable because of its *arrows*, not its dots. Measured
   on a 47-concept bundle: 227 links over 47 concepts, three quarters of them
   crossing a directory boundary, at an average degree of 9.7 — every dot in a
   thicket, and no amount of moving them apart fixes that.

   Three settings, because there are three honest amounts of wiring:

     all     the graph as authored. 227 arrows.
     spine   each concept's single strongest link — the backbone Ruby already
             computed (OKF::Bundle::Skeleton, the `keep_at === 0` set, inlined
             as EDGE_CUT). 50 arrows on that bundle, 476 of 1829 on a
             414-concept one: about one line per concept, which is tree
             density. It is chosen rather than sampled, and the property that
             earns it the name is that it *touches every linked concept*, so
             nothing is left floating.
     none    no arrows at all. The cleanest picture and the fastest to paint.

   In every setting, selecting a concept reveals that concept's own links in
   full. The wiring was never the answer to a standing question — "what is in
   this bundle and how is it organised" is what a reader arrives with, and 227
   lines were drowning it — but it is exactly the answer to "what does *this*
   connect to", asked one concept at a time.

   This layer only ever hides edges. It composes with cluster, file-tree and the
   index layer rather than excluding them, which is the whole point: `--map` is
   nothing but this set to `none` with the boxes on, and other combinations are
   just as reachable. */
/* The layer opens on `all`, unless the graph is dense enough that its arrows are
   a thicket — then it opens on its spine (each concept's strongest link, the
   backbone the boot split already lays out on). Density is undirected degree,
   the measure this whole read is written in: the bundle that drove it ran 9.7, a
   tree runs about 2, and THICKET_DEGREE sits between so a graph a reader can
   already take in is left on `all`. Decided *here*, before the cytoscape() boot
   frame reads linkMode, so a split bundle lays out on its spine and reveals it
   without ever flashing the full set. `--map` overrides this to `none` below —
   an explicit request outranks the heuristic. */
const THICKET_DEGREE=6;
const denseGraph=!!EDGE_CUT&&EDGE_CUT.length===EDGES.length&&NODES.length>0&&(2*EDGES.length/NODES.length)>=THICKET_DEGREE;
let linkMode=(denseGraph&&!<%= map_json %>)?'spine':'all';
const linksSeg=document.getElementById('links');
const linkBtns=[ ...linksSeg.querySelectorAll('[data-links]') ];
/* The markup checks `all`; if density opened us elsewhere, move the check to
   match before the reader sees it. */
if(linkMode!=='all')linkBtns.forEach(b=>b.setAttribute('aria-checked',String(b.dataset.links===linkMode)));

/* Every edge that is a *link*. The structural ones (`tree` in file-tree mode,
   `ixe` under the index layer) are somebody else's picture, never this one's
   noise, so they are never touched. */
const linkEdges=()=>cy.edges().not('.tree').not('.ixe');
/* Which edges this setting draws. `cut` rides on each edge's own data (see the
   cytoscape() call), so the spine is a comparison and never a lookup. */
const linkShown=(e)=>linkMode==='all'||(linkMode==='spine'&&e.data('cut')===0);
function linkVisibility(){if(treeMode)return;
 linkEdges().forEach(e=>e.toggleClass('linkhid',!linkShown(e)));}
/* The selected concept's arrows, in full, whatever the setting. Called from
   focusNode so it rides the gesture the reader already makes rather than
   adding one of its own. */
function linkReveal(ele){if(linkMode==='all')return;
 linkVisibility();
 if(ele&&ele.length)ele.connectedEdges().not('.tree').not('.ixe').removeClass('linkhid');}

function setLinks(mode){if(mode===linkMode)return;
 linkMode=mode;
 linkBtns.forEach(b=>b.setAttribute('aria-checked',String(b.dataset.links===mode)));
 if(mode==='all')cy.edges().removeClass('linkhid');else linkVisibility();}
linkBtns.forEach(b=>{b.onclick=()=>setLinks(b.dataset.links);});
/* Arrow keys move within a radio group — that is the contract `role=radiogroup`
   makes, and a group that only answers to clicks has made a promise it does not
   keep. Tab still enters and leaves the group as one stop. */
linksSeg.onkeydown=e=>{const i=linkBtns.indexOf(document.activeElement);if(i<0)return;
 const d=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;
 if(!d)return;
 e.preventDefault();
 const next=linkBtns[(i+d+linkBtns.length)%linkBtns.length];
 next.focus();setLinks(next.dataset.links);};
/* `okf server --map` / `okf render --map` open here: no arrows, and the
   directories boxed. Not a mode of its own — a *starting point* made of two
   ordinary controls, both of which the reader can move afterwards. Either half
   alone is half a picture: arrows off without boxes leaves a scatter of dots
   with nothing to read them against, and boxes with every arrow is the thicket
   this began with.

   Deferred a frame, and not for tidiness: setClustered reaches ensureLayout and
   state declared elsewhere in this script. An inline call hit a binding in its
   temporal dead zone once already, and the ReferenceError took every top-level
   statement after this line with it — the page came up looking almost right,
   with the palette, the keyboard map and the boot fit all silently unbound. A
   frame is enough: the script has finished by then. */
/* A dense graph opened on its spine at boot (see linkMode above); the hiding
   itself still has to run once. A *split* bundle got it for free — the boot
   rAF's applyGraphFilter already ran linkVisibility under the spine mode. A
   bundle under the split floor did not, so apply it here, on the same deferred
   frame and for the same TDZ reason. --map wins and needs no separate spine
   pass: `none` hides strictly more. */
if(<%= map_json %>)requestAnimationFrame(()=>{setLinks('none');setClustered(true);});
else if(denseGraph)requestAnimationFrame(linkVisibility);

