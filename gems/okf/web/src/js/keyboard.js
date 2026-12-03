/* ── keyboard ──
   A module that runs after the core. It has to: the touch card's Esc listener
   (concept-preview.js) must be registered before this one, so it reads the
   overlays before this one closes them. */
import { SEARCH_ENDPOINT, HUB_PATH } from "./payload.js";
import { esc } from "./lib/html.js";
import { setSide, gbody } from "./inspector.js";
import { dgv, closeDiagram, goRail, SEARCH_PH, view, searchInput, fitGraph, deselect } from "okf:core";
/* 2 is no longer a special case: every one of these goes through the rail, so
   `3` reaches the Files tab from the Indexes tab — it used to call setView
   ('files') while already on it, early-return, and do nothing at all. */
const VIEW_KEYS={'1':'graph','2':'index','3':'files','4':'catalog','5':'tags','6':'stats'};
const swModal=document.getElementById('sw');
/* The ? sheet reads this, and it is written directly against the handler below
   because the two have to move together: a shortcut list that has drifted from
   the keys is worse than no list, since it is believed. Anything bound down
   there earns a line up here. */
const KEYS=[
 [ '1 – 6', 'switch view — graph, index, files, catalog, tags, stats' ],
 [ '/', 'search the current view (where it has one)' ],
 [ '\\', 'show or hide the inspector — graph' ],
 [ '0', 'fit the graph to the screen — graph' ],
 [ /Mac|iP/.test(navigator.platform||'')?'⌘K':'Ctrl-K',
   SEARCH_ENDPOINT!==null?(HUB_PATH!==null?'search every bundle, switch bundle, or jump to a view'
     :'search this bundle, or jump to a view')
   :HUB_PATH!==null?'switch bundle, or jump to a view':'jump to a view' ],
 [ '⌥ drag', 'move a cluster box — a plain drag pans the canvas' ],
 [ '?', 'this list' ],
 [ 'Esc', 'close what is open, or clear the graph selection' ]
];
const kb=document.getElementById('kb');
let kbLast=null;
function kbOpen(){document.getElementById('kb-list').innerHTML=KEYS.map(r=>`<dt><kbd>${esc(r[0])}</kbd></dt><dd>${esc(r[1])}</dd>`).join('');
 kbLast=document.activeElement;kb.hidden=false;document.getElementById('kb-x').focus();}
function kbClose(){kb.hidden=true;if(kbLast&&kbLast.focus)kbLast.focus();}
document.getElementById('kb-x').onclick=kbClose;
/* the rail's ? is the only way in that does not require already knowing the key
   — a shortcut sheet reachable only by shortcut helps whoever needs it least */
document.getElementById('btn-help').onclick=()=>{kb.hidden?kbOpen():kbClose();};
kb.addEventListener('mousedown',e=>{if(e.target===kb)kbClose();});
addEventListener('keydown',e=>{if(!dgv.hidden){if(e.key==='Escape')closeDiagram();return;}
 if(swModal&&!swModal.hidden)return; /* the bundle switcher is modal — no shortcuts leak behind it */
 /* modal too, and ? closes what ? opened */
 if(!kb.hidden){if(e.key==='Escape'||e.key==='?'){e.preventDefault();kbClose();}return;}
 if(e.target.matches('input,select,textarea'))return;
 if(VIEW_KEYS[e.key]){goRail(VIEW_KEYS[e.key]);}
 /* only where there is something to focus: stats hides the box, and a key that
    silently focuses nothing reads as a broken shortcut */
 else if(e.key==='/'&&SEARCH_PH[view]){e.preventDefault();searchInput.focus();}
 else if(e.key==='?'){e.preventDefault();kbOpen();}
 else if(e.key==='\\'&&view==='graph'){setSide(gbody.getAttribute('data-side')==='hidden'?'default':'hidden');}
 else if(e.key==='0'&&view==='graph'){fitGraph();}
 else if(e.key==='Escape'&&view==='graph'){deselect();}
});

