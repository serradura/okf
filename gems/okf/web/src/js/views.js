/* ── view switching ── */
export let view='graph';
const inited={};
/* Which views have a search, and what it is called there — one table, because
   three things need the same answer: the placeholder, whether `/` has anywhere
   to go, and (mirrored in CSS) whether the box is shown at all. Stats is the
   only view absent here: it reads, it does not filter. */
export const SEARCH_PH={graph:'search concepts…',catalog:'search concepts…',files:'filter files…',tags:'search tags…'};
export function goToGraph(id){setView('graph');requestAnimationFrame(()=>select(id));}
export function setView(v){if(v===view)return;view=v;document.getElementById('app').setAttribute('data-view',v);
 railActive();ctlBadge();
 document.querySelectorAll('.view').forEach(s=>s.classList.toggle('active',s.id==='view-'+v));
 const ph=SEARCH_PH[v];
 if(ph!==undefined){searchInput.placeholder=ph;searchInput.value=q[v]||'';}
 if(v==='graph')requestAnimationFrame(()=>cy.resize());
 if(v!=='graph')hello2();
 if(v==='catalog'&&!inited.catalog)initCatalog();
 if(v==='files'&&!inited.files)initFiles();
 if(v==='tags'&&!inited.tags)initTags();
 if(v==='stats'&&!inited.stats)initStats();
 /* the count and the dead-end offer belong to the view's own query, so they
    re-decide on every switch — including into a view that has no box at all */
 bridgeSync();}
/* Which rail item the page is standing on — the view, except where two rail
   items share one. Index is a shortcut into Files that opens the root map, so
   while that map is what is open the reader is standing on Index and the rail
   has to say so; anything else in Files, a *nested* index.md included, is
   Files. Returning `view` flat lit Files on the one screen the reader reached by
   asking for Index, which reads as the click having gone somewhere else. */
const ROOT_INDEX='index.md';
function activeRail(){return view==='files'&&fileSel===ROOT_INDEX?'index':view;}
/* And everything that has to *go* somewhere clicks the rail item rather than
   calling setView: "index" is not a view, so setView alone lands on one that
   does not exist, and even for Files it would arrive without opening the map
   that makes it Index. The rail button already gets this right; this is how the
   keyboard and the palette borrow it instead of drifting from it. */
export function goRail(v){const b=document.querySelector('.rail-item[data-view="'+v+'"]');if(b)b.click();}
function railActive(){const v=activeRail();
 document.querySelectorAll('.rail-item').forEach(b=>b.classList.toggle('active',b.dataset.view===v));}
/* The root map, opened. There is no longer a view to send anyone to instead:
   index.md is a row in the tree like any other, so "read the index" can only
   mean the file. */
export function readIndex(){setView('files');openReserved('index','index.md');}
/* The second beat, and only where it is true: above 768px the rail is on screen
   and needs no introduction. It fires on *leaving the graph* rather than off the
   first note's button, so the reader who dismissed that note and found their own
   way still gets told where the views went. Opening the menu answers it — the
   reader has demonstrably found ☰, so the note stops asking. */
export function hello2Done(){const h=document.getElementById('hello2');
 /* only a note on screen can be answered. ☰ is the *only* way off the graph on
    a compact layout, so the first tap always comes before the note — marking it
    done there would burn the flag on a hint the reader never saw. */
 if(h.hidden)return;
 h.hidden=true;try{localStorage.setItem('okf-hello2','1');}catch(err){}}
function hello2(){try{
 if(localStorage.getItem('okf-hello2'))return;
 if(!matchMedia('(max-width:768px)').matches)return;
 document.getElementById('hello2').hidden=false;
}catch(err){}}
document.getElementById('hello2-x').addEventListener('click',hello2Done);
/* Index is a shortcut, not a view: it opens the root map exactly as the
   first-visit note's button does. Keeping it in the rail (and so in the palette,
   which reads the rail) costs nothing now that `activeRail()` answers with the
   view it lands on — Files — so nothing has to invent a place for it to be. */
document.querySelectorAll('.rail-item').forEach(b=>b.onclick=()=>{
 if(b.dataset.view==='index')return readIndex();
 setView(b.dataset.view);});
