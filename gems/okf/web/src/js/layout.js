/* ── layout: 5 built-ins + extension layouts loaded lazily on first use ── */
export const layoutSel=document.getElementById('layout');
const LAYOUT_EXT={
 fcose:{srcs:[['okf-cdn:layout-base/layout-base.js','okf-sri'],['okf-cdn:cose-base/cose-base.js','okf-sri'],['okf-cdn:cytoscape-fcose/cytoscape-fcose.js','okf-sri']],reg:'cytoscapeFcose'},
 dagre:{srcs:[['okf-cdn:dagre/dist/dagre.min.js','okf-sri'],['okf-cdn:cytoscape-dagre/cytoscape-dagre.js','okf-sri']],reg:'cytoscapeDagre'},
 cola:{srcs:[['okf-cdn:webcola/WebCola/cola.min.js','okf-sri'],['okf-cdn:cytoscape-cola/cytoscape-cola.js','okf-sri']],reg:'cytoscapeCola'}
};
const loadedExt={};
/* Lazy-load a pinned CDN script and verify its SRI digest before execution.
   Each caller names the package's file; the build (web/cdn.rb) writes the URL
   at the version web/package.json pins, and the digest of that file. */
export function loadScript(src,integrity){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;if(integrity){s.integrity=integrity;s.crossOrigin='anonymous';}s.onload=res;s.onerror=()=>rej(new Error(src));document.head.appendChild(s);});}
async function ensureLayout(name){const ext=LAYOUT_EXT[name];if(!ext||loadedExt[name])return true;
 try{for(const [src,integrity] of ext.srcs)await loadScript(src,integrity);cytoscape.use(window[ext.reg]);loadedExt[name]=true;return true;}
 catch(e){console.warn('layout '+name+' failed to load',e);return false;}}
/* Labels count as part of a node's footprint (nodeDimensionsIncludeLabels) —
   the captions here run 3-6x wider than the circles, so spacing by the circle
   alone stacked every caption onto its neighbours. Edge lengths follow the same
   ruler: an ideal length shorter than a label's box (wrap at 120px) *instructs*
   linked nodes to overlap, so the force layouts ask for ~170 between centres —
   the footprint plus a gap, no more (240 read as wasteland). nodeOverlap
   keeps a real gap between boxes in cose; avoidOverlap + spacingFactor do the
   same for the geometric layouts. Extras are ignored by layouts that don't know
   them. */
/* Past this many concepts a layout transition stops being orientation and starts
   being the reason the tab is unresponsive. Measured in nodes rather than edges
   because it is the node re-render that costs. */
const ANIMATE_MAX=250;
/* `'end'`, never `true`. The force layouts read `animate:true` as "render every
   tick of the simulation" — that is the visible bounce, and it is hundreds of
   full re-renders for one settle. `'end'` runs the same simulation headless and
   moves the nodes once, into the same final positions. Above ANIMATE_MAX even
   that one transition is dropped: at that size the move itself is the jank, and
   a graph that appears laid out beats a graph that arrives slowly. */
function animateMode(){return cy.nodes().filter(n=>!n.isParent()).length>ANIMATE_MAX?false:'end';}
function layoutOpts(name){const base={animate:animateMode(),padding:40,nodeOverlap:24,avoidOverlap:true,spacingFactor:1.2,nodeDimensionsIncludeLabels:true};
 if(name==='fcose')return{...base,name:'fcose',quality:'default',nodeRepulsion:6500,idealEdgeLength:160,nodeSeparation:100,packComponents:true};
 if(name==='dagre')return{...base,name:'dagre',rankDir:'TB',nodeSep:26,rankSep:55,edgeSep:12};
 if(name==='cola')return{...base,name:'cola',maxSimulationTime:2500,edgeLength:160,nodeSpacing:8};
 if(name==='cose')return{...base,name:'cose',nodeRepulsion:9000,idealEdgeLength:170};
 return{...base,name};}
export async function runLayout(name){if(await ensureLayout(name))cy.layout(layoutOpts(name)).run();else layoutSel.value='cose';}
layoutSel.onchange=e=>{if(clustered)return;runLayout(e.target.value);};
layoutSel.value=LAYOUT;

