/* ── deep links ── */
import { byId } from "./payload.js";
import { layoutSel, runLayout, readIndex, setView, goToGraph } from "okf:core";
const Q=new URLSearchParams(location.search),QL=Q.get('layout'),QS=Q.get('select');
if(QL&&[...layoutSel.options].some(o=>o.value===QL)){layoutSel.value=QL;runLayout(QL);}
const QV=Q.get('view');
if(QV==='index')readIndex();
else if(QV&&document.querySelector('.rail-item[data-view="'+CSS.escape(QV)+'"]'))setView(QV);
/* Both of these name a *node*, so each has to carry the view with it: the page
   can now be standing on the index when one is read, and selecting into a graph
   nobody is looking at is a silent no-op. goToGraph on the graph is a no-op
   itself (setView returns early), so this costs the old path nothing. */
function fromHash(){try{const h=decodeURIComponent((location.hash||'').slice(1));if(h&&byId[h])goToGraph(h);}catch(e){}}
addEventListener('hashchange',fromHash);
if(QS&&byId[QS])goToGraph(QS);else fromHash();

