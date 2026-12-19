/* ── full-text search (MiniSearch, lazy) ──
   loadScript-loads the pinned build on first focus, then builds one index over
   FT_FIELDS. combineWith:'AND' + prefix keeps as-you-type search intuitive;
   fuzzy:0.2 tolerates typos; the boosts mirror the Ruby port's field weights
   (title>id>tags>type=description>body). Until it is ready — or if the CDN is
   unreachable — ftMatch returns null and each view keeps its substring filter,
   so the box is never dead. */
let _MiniSearch=null,ftIndex=null,ftBuilding=null;
function loadMiniSearch(){return _MiniSearch||(_MiniSearch=loadScript('https://cdn.jsdelivr.net/npm/minisearch@7.2.0/dist/umd/index.js','sha384-KuHy7eg9MqWBVrMXJC0WN6q4d3+KBquZ3Htgex79A4REptrDvGOXfAgZ0VOJ1Mdx').then(()=>window.MiniSearch));}
function buildFtIndex(){return ftIndex?Promise.resolve(ftIndex):(ftBuilding||(ftBuilding=Promise.all([loadMiniSearch(),getCatalog()]).then(([MiniSearch,list])=>{
 const idx=new MiniSearch({idField:'id',fields:FT_FIELDS,storeFields:['id'],
  extractField:(doc,f)=>f==='tags'?(doc.tags||[]).join(' '):f==='body'?((EMBED&&EMBED.bodies[doc.id])||''):f==='sources'?((EMBED&&EMBED.sources[doc.id])||''):(doc[f]==null?'':String(doc[f])),
  searchOptions:{prefix:true,fuzzy:0.2,combineWith:'AND',boost:{title:5,id:4,tags:3,type:2,description:2,sources:1,body:1}}});
 idx.addAll(list);ftIndex=idx;
 if((view==='graph'||view==='catalog'||view==='files')&&(q[view]||'').trim())applySearch();
 return idx;}).catch(()=>{ftBuilding=null;return null;})));}
/* The ranked set of ids a query matches, or null → the caller keeps its own
   substring filter (index not ready, or an empty query that shows everything). */
function ftMatch(text){const t=(text||'').trim();if(!ftIndex||!t)return null;return new Set(ftIndex.search(t).map(r=>r.id));}
/* The Indexes tab lists the authored reserved files (log.md + each index.md).
   Those are not concepts, so they ride in a second small index keyed by path,
   over each file's path and its body/content — same engine, so the Indexes tab
   searches full text just like the concept views instead of matching only the
   filename. Built lazily on the first search while that tab is open. */
let ftResIndex=null,ftResBuilding=null;
function buildFtResIndex(){return ftResIndex?Promise.resolve(ftResIndex):(ftResBuilding||(ftResBuilding=Promise.all([loadMiniSearch(),getIndex(),getLogs()]).then(([MiniSearch,dirs,logs])=>{
 const docs=[];
 logs.forEach(l=>docs.push({id:'log:'+l.path,path:l.path,text:l.path+' '+(l.content||'')}));
 dirs.forEach(d=>{if(d.present)docs.push({id:'idx:'+d.index_path,path:d.index_path,text:d.index_path+' '+(d.body||'')});});
 const idx=new MiniSearch({idField:'id',fields:['path','text'],storeFields:['path'],searchOptions:{prefix:true,fuzzy:0.2,combineWith:'AND',boost:{path:3,text:1}}});
 idx.addAll(docs);ftResIndex=idx;
 if(view==='files'&&(q.files||'').trim())refreshTree();
 return idx;}).catch(()=>{ftResBuilding=null;return null;})));}
function ftResMatch(text){const t=(text||'').trim();if(!ftResIndex||!t)return null;return new Set(ftResIndex.search(t).map(r=>r.path));}
function applySearch(){if(view==='graph')applyGraphFilter();else if(view==='catalog')renderCatalog();else if(view==='tags')renderCloud();else if(view==='files')refreshTree();}
searchInput.oninput=()=>{q[view]=searchInput.value;buildFtIndex();applySearch();};
searchInput.onfocus=()=>{buildFtIndex();};

