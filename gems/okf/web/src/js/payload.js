/* ═══ JS sections, in file order ════════════════════════════════════════════
   Same `── name ──` banners as the CSS above; same grep prints them with live
   line numbers.

     payload + derived indexes     Cytoscape (style, instance)
     Mermaid (lazy)                fullscreen diagram viewer
     inspector                     drag-resize splitters
     graph filters                 layout
     cluster by directory          file-tree mode
     the authored layer            fit to screen
     view switching                full-text search
     catalog                       files
     tags                          stats
     theme / fullscreen            §8 map payload · §9 log payload
     command palette               the search bridge
     concept preview (touch)       mobile drawer + sheet
     keyboard                      deep links · first visit

   ── What actually couples these ──────────────────────────────────────────
   The sections are tidy lexically and entangled at runtime, which is why a
   change in one breaks another. Three seams carry almost all of it:

   1. `applyGraphFilter()` is the shared sink. The search box, the three chip
      groups in the slide-over, the inspector's focus chips and cluster mode
      all funnel into it, and it reads `q.graph`, `activeTypes`, `activeTags`,
      `activeDirs` and `ftMatch()` together. Touching any one caller can
      change what the other four produce.
   2. `setView()` reaches into nearly every section — it toggles the tool
      groups, seeds a view on first entry via `inited`, and has to
      `cy.resize()` on the way back to the graph, because Cytoscape measures a
      hidden container as 0×0 and returns collapsed without it.
   3. The lazy caches — `CATALOG`, `INDEX`, `LOGS`, `ftIndex` — are each
      filled by one section and read by three or four. A stale one is
      invisible until an unrelated view renders wrong.

   The mode flags (`clustered` + `clusterDepth`, `treeMode`, `ixNodes`,
   `ixOnly`, `view`) are
   read across boundaries too: each rebuilds the graph's elements and must
   undo itself exactly, or its nodes leak into the plain view.

   All of the above is pinned by test/browser/ — `bundle exec rake
   test:browser`. Run it before and after editing this file; it drives the
   real page in Chromium and fails on any error the page throws.
   ═════════════════════════════════════════════════════════════════════════ */
/* Every server-side value arrives in one JSON element, written and escaped
   against a closing script tag by OKF::Render::Graph#boot_json; each constant
   below is one of its keys. Nothing in the script is interpolated, so a value
   can reach it only through this parse. */
const BOOT=JSON.parse(document.getElementById('okf-boot').textContent);
const NODES=BOOT.nodes, EDGES=BOOT.edges, TYPES=BOOT.types, TAGS=BOOT.tags;
/* Index-aligned with EDGES: the cut each link survives (OKF::Bundle::Skeleton).
   Read once, at boot, to lay the graph out on its strongest links first — which
   is earlier than any fetch could answer, and the whole reason it is inlined
   rather than served from /skeleton with the arcs. */
const EDGE_CUT=BOOT.edgeCut;
const NODE_ENDPOINT=BOOT.nodeEndpoint, META_ENDPOINT=BOOT.metaEndpoint;
const BUNDLE=BOOT.bundle;
/* Where the page starts: the layout `--layout` named, and whether `--map` asked
   for the Map view. Boot states, not modes — the reader can change both. */
const LAYOUT=BOOT.layout, OPEN_IN_MAP=BOOT.map;
const CATALOG_ENDPOINT="catalog",INDEX_ENDPOINT="index",LOG_ENDPOINT="log";
/* The hub's bundle switcher (⌘/Ctrl-K). SIBLINGS is empty for a standalone
   server and for `okf render`, so a single bundle or a static file offers none. */
const SIBLINGS=BOOT.siblings, SELF_SLUG=BOOT.selfSlug, HUB_PATH=BOOT.hubPath;
/* The hub's cross-bundle search, mount-relative — null for a standalone server
   and for `okf render`, where there is no set of bundles to search. */
const SEARCH_ENDPOINT=BOOT.searchEndpoint;
/* The hub root, mount-relative — where the Bundles panel reads /bundles and
   posts /registry/<verb>. Null for a standalone server and for `okf render`,
   and that null is the gate: neither has a registry behind it, so neither ever
   shows the ⚙. MANAGE_TOKEN is null wherever a write would be refused anyway
   (a read-only bind, an ephemeral set), so the page holds no credential it
   cannot use — and the panel reads that null to explain itself. */
const MANAGE_ROOT=BOOT.manageRoot, MANAGE_TOKEN=BOOT.manageToken;
/* null when served live (`okf server`) — the getters below fetch the endpoints
   above. `okf render` injects a payload {catalog,index,logs,bodies,sources}, and every
   getter resolves from it instead (the /node/meta trust line composed from the
   catalog row), so one file needs no server and the endpoint consts above go inert. */
const EMBED=BOOT.embed;
/* Full-text search state (MiniSearch, lazy — built on first search). One ranked
   index behind the search box for the graph, catalog and files views. It indexes
   title/id/type/tags/description in every mode, plus each concept body and its
   source text wherever the page already holds them: `okf render` bakes both in,
   so a static file searches them offline; the live server keeps bodies lazy and
   carries only a source *count* on a catalog row, so its index stays
   metadata-only until a backend body index arrives. The asymmetry is
   pre-existing and deliberate — spending body-sized bytes on every /catalog
   fetch to serve one view is the trade the payload already refuses for `body`
   (see .okf/capabilities/search.md). Same 7.2.0 build and config as the Ruby
   port, so a Ruby-built index and this one rank identically. */
const FT_FIELDS=['title','id','type','tags','description'].concat(EMBED?['body','sources']:[]);
let _MiniSearch=null,ftIndex=null,ftBuilding=null;
const descOf={};
const MIN=BOOT.minSize, MAX=BOOT.maxSize;
const PALETTE=["#6E56CF","#D97757","#22C55E","#3B82F6","#EAB308","#EC4899","#14B8A6","#F97316","#A855F7","#0EA5E9","#84CC16","#EF4444","#64748B"];
const root=document.documentElement;
const byId=Object.fromEntries(NODES.map(n=>[n.id,n]));
const outL={}, inL={};
NODES.forEach(n=>{outL[n.id]=[];inL[n.id]=[];});
EDGES.forEach(e=>{outL[e.source].push(e.target);inL[e.target].push(e.source);});
const typeOf={};Object.entries(TYPES).forEach(([t,ids])=>ids.forEach(id=>typeOf[id]=t));
const tagsOf={};NODES.forEach(n=>tagsOf[n.id]=[]);Object.entries(TAGS).forEach(([t,ids])=>ids.forEach(id=>{(tagsOf[id]=tagsOf[id]||[]).push(t);}));
const types=Object.keys(TYPES).sort();
const color=Object.fromEntries(types.map((t,i)=>[t,PALETTE[i%PALETTE.length]]));
const deg=id=>(outL[id]||[]).length+(inL[id]||[]).length;
const szOf=id=>Math.max(MIN,Math.min(MAX,MIN+deg(id)*4));
// Quotes included, because this escape feeds attributes as well as text:
// `href="${esc(...)}"` breaks out of its own quoting the moment one survives.
// The Ruby half of the page escapes the same set (Rack::Utils.escape_html), and
// an escape whose safety depends on where the caller happens to interpolate it
// is the shape of the XSS this page's trust boundary exists to refuse.
const esc=s=>(s==null?'':String(s)).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cvar=n=>getComputedStyle(root).getPropertyValue(n).trim();
const isDark=()=>root.getAttribute('data-theme')==='dark';
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
/* A concept's directory — the whole path, "." at the root — mirroring the
   `dir` every catalog row carries. This used to be `areaOf`, the *first path
   segment* only: a word the OKF spec never uses, and a projection that made
   nested clustering impossible because everything below level one was already
   thrown away before the boxes were drawn. */
const dirOf=id=>{const i=id.lastIndexOf('/');return i<0?'.':id.slice(0,i);};
const dirDepth=d=>d==='.'?0:d.split('/').length;
const dirTrunc=(d,n)=>d==='.'?'.':d.split('/').slice(0,n).join('/');
const dirParent=d=>{const i=d.lastIndexOf('/');return i<0?null:d.slice(0,i);};
/* The one rule `okf --dir` uses, verbatim: a directory names itself and
   everything beneath it. "." needs no special case — nothing starts with "./",
   so the root selects only what lives directly in it. */
const underDir=(d,path)=>d===path||d.indexOf(path+'/')===0;
/* `.` is the data; `(root)` is what a human reads. A box caption is the last
   segment — a full path on every nested box would bury the picture in text. */
const dirLabel=d=>d==='.'?'(root)':d.split('/').pop()+'/';
/* Where a bundle lives, for the rows that name it — and only where that says
   something its slug does not. The slug is the name (`@okf-gem`, /b/okf-gem/);
   the folder is a fact about it, so a row shows the fact beside the name and
   drops it when the two read alike. Server-side twin: Bundle::Folder.label,
   which is what `title` already arrived as. */
const bundleWhere=b=>b.title===b.slug?'':(b.title||'');

