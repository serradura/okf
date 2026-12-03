/* ── files ── */
let fileSel=null;
function initFiles(){inited.files=true;refreshTree();}
/* The tree column has two tabs. Files: the per-directory concept groups,
   foldable. Indexes: the authored layer flat — the log first (it is the
   chronological index), then every index.md, root before nested. Reserved
   files come from the /index and /log payloads — they are not concepts, so
   the catalog cannot know them. */
let IXDIRS=null,LOGPATHS=null;
let ixOnly=false;
const collapsedDirs=new Set();
let lastFileDirs=[];
const foldAllBtn=document.getElementById('ftree-foldall');
function dirOfPath(p){return p.indexOf('/')<0?'.':p.split('/').slice(0,-1).join('/');}
/* Folding the files list down to its header. Lives out here because the tree
   itself has a reason to call it: on a compact layout the list is stacked on
   top of the reader, so a list with nothing left in it should hand the screen
   back rather than sit there empty. */
let foldedByRoot=false;
export function treeMin(on){const g=document.querySelector('.files-grid'),b=document.getElementById('ftree-min');
 if(!g||!b)return;g.classList.toggle('tree-min',on);
 b.setAttribute('aria-expanded',on?'false':'true');
 b.setAttribute('aria-label',on?'Expand file list':'Collapse file list');}
/* Reopening a list the root folded undoes that collapse too. The list's own
   toggle lives with the mobile chrome and calls this, so foldedByRoot is
   written only here. */
export function unfoldRoot(){if(!foldedByRoot)return;foldedByRoot=false;collapsedDirs.delete('.');refreshTree();}
/* Every parent→child step on the way from a directory up to the root. The tree
   is built from these rather than from the directory names alone, so a folder
   holding nothing but folders still renders as their parent: `core` has to exist
   for `core/configurations` to sit inside it, even when no file lives in `core`. */
function dirParents(dir){const out=[];let d=dir;
 while(d!=='.'){const p=dirOfPath(d);out.push([ p,d ]);d=p;}
 return out;}
/* One reserved row. `label` is what the reader reads: the bare filename when the
   row sits inside the folder that owns it, the whole path when it stands in for
   that folder. `data-path` is the real one either way. */
function resRow(r,depth,label){
 const icon=r.kind==='index'?'<path d="M4 5h16M4 9.6h10.5M4 14.2h16M4 18.8h7.5"/>':'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.3V12l3.2 2"/>';
 return `<button class="file res${fileSel===r.path?' sel':''}" data-res="${r.kind}" data-path="${esc(r.path)}" title="${esc(r.path)}" style="--d:${depth}"><span class="fn"><svg class="ricon" viewBox="0 0 24 24">${icon}</svg><span class="rn">${esc(label)}</span><span class="badge-res">${r.kind==='index'?'map':'log'}</span></span></button>`;}
/* Narrowed to the authored layer, a folder owns exactly one row — so its header
   is a line of chrome per map, and a reader scrolls twice as far to read half as
   much. The row stands where the header stood, at the folder's own depth and
   carrying the path: the flat list the tab used to show, with the nesting still
   legible in the indent. */
function flatRes(res){
 const dirs=Object.keys(res).sort((a,b)=>a==='.'?-1:b==='.'?1:(a<b?-1:1));
 return dirs.map(d=>{const depth=d==='.'?0:d.split('/').length;
  return res[d].map(r=>resRow(r,depth,r.path)).join('');}).join('');}
/* One tree, both layers. The authored files used to live on a second tab as a
   flat list of paths, which put a directory's own map somewhere other than the
   directory — the one place a reader looks for it. They are rows now, at the top
   of the folder they document. */
function renderTree(list){const s=(q.files||'').toLowerCase();
 const el=document.getElementById('ftree-list');
 const ft=fileTypeCombo.get(), fg=fileTagCombo.get();const ids=ftMatch(q.files);
 const rows=ixOnly?[]:list.filter(c=>(!ft||c.type===ft)&&(!fg||c.tags.indexOf(fg)>=0)&&(ids?ids.has(c.id):(!s||(c.title+' '+c.id+' '+c.description).toLowerCase().includes(s))));
 /* Reserved files carry neither a type nor tags, so either combo filtering is
    a statement about concepts and they step aside for it. */
 const res={};let resCount=0;
 if(!ft&&!fg){
  if((q.files||'').trim())buildFtResIndex();
  const rset=ftResMatch(q.files);
  const keep=p=>rset?rset.has(p):(!s||p.toLowerCase().includes(s));
  (IXDIRS||[]).forEach(d=>{if(d.present&&keep(d.index_path))(res[d.dir]=res[d.dir]||[]).push({kind:'index',path:d.index_path});});
  (LOGPATHS||[]).forEach(p=>{if(keep(p))(res[dirOfPath(p)]=res[dirOfPath(p)]||[]).push({kind:'log',path:p});});
  Object.keys(res).forEach(d=>{res[d].sort((a,b)=>a.kind===b.kind?0:(a.kind==='index'?-1:1));resCount+=res[d].length;});
 }
 /* Reported here rather than at the end, because the ixOnly branch below
    returns early — and a count that skips a mode is worse than no count. The
    tree's rows are concepts *plus* the reserved files, so the total is too. */
 bridgeReport('files',rows.length+resCount,(ixOnly?0:NODES.length)+(IXDIRS||[]).filter(d=>d.present).length+(LOGPATHS||[]).length);
 if(ixOnly){el.innerHTML=flatRes(res)||'<p class="empty" style="padding:14px">No index.md or log.md files'+(s?' match.':' yet.')+'</p>';
  lastFileDirs=[];syncFoldAll();
  el.querySelectorAll('.file[data-res]').forEach(b=>b.onclick=()=>openReserved(b.dataset.res,b.dataset.path));
  return;}
 const groups={};rows.forEach(c=>{(groups[c.dir]=groups[c.dir]||[]).push(c);});
 /* Directories nest. A sorted list of full paths made `core` and
    `core/configurations` siblings, which reads as two unrelated folders instead
    of a parent and its child — and left the depth of a bundle invisible. */
 const kids={};
 Object.keys(groups).concat(Object.keys(res)).forEach(d=>dirParents(d).forEach(pair=>{
  const set=kids[pair[0]]=kids[pair[0]]||[];if(set.indexOf(pair[1])<0)set.push(pair[1]);}));
 Object.keys(kids).forEach(k=>kids[k].sort());
 /* The fold controls read every folder in the tree, not just the ones on screen:
    computed from the walk itself, "collapse all" stays reversible after the root
    closes and hides the rest. */
 const dirs=[];(function walk(d){dirs.push(d);(kids[d]||[]).forEach(walk);})('.');
 lastFileDirs=dirs;syncFoldAll();
 if(!rows.length&&!resCount){el.innerHTML='<p class="empty" style="padding:14px">'+
  (ixOnly?('No index.md or log.md files'+(s?' match.':' yet.')):'No files match.')+'</p>';return;}
 /* A directory's own map and log, above the folders and files they cover. */
 function resIn(dir,depth){return (res[dir]||[]).map(r=>resRow(r,depth,r.path.split('/').pop())).join('');}
 /* Collapse is honored whether or not a search is active — a search that force-
    expanded every folder left the fold clicks dead. A folder that matches still
    shows its header, so a collapsed group is never a hidden match. Closing a
    folder now takes its subtree with it, because the subtree renders from inside. */
 function subtree(dir,depth){
  const closed=collapsedDirs.has(dir);
  const name=dir==='.'?esc(BUNDLE):esc(dir.split('/').pop())+'/';
  const head=`<button class="ffolder${closed?' closed':''}${dir==='.'?' root':''}" data-dir="${esc(dir)}" style="--d:${depth}"><svg class="chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg><span>${name}</span></button>`;
  if(closed)return head;
  return head
   +resIn(dir,depth+1)
   +(kids[dir]||[]).map(k=>subtree(k,depth+1)).join('')
   +(groups[dir]||[]).map(c=>{const cc=color[c.type]||'#64748b';const fname=c.id.split('/').pop()+'.md';
     return `<button class="file${fileSel===c.id?' sel':''}" data-id="${esc(c.id)}" style="--d:${depth+1}"><span class="fn"><span class="dot" style="background:${cc}"></span>${esc(fname)}</span>${c.description?`<span class="fd">${esc(c.description)}</span>`:''}</button>`;}).join('');}
 el.innerHTML=subtree('.',0);
 el.querySelectorAll('.ffolder').forEach(b=>b.onclick=()=>{const d=b.dataset.dir;
  if(collapsedDirs.has(d))collapsedDirs.delete(d);else collapsedDirs.add(d);renderTree(list);
  /* Closing the root leaves a single row above a column of nothing, so on a
     compact layout the list hands the screen back. Remember *why*: reopening it
     has to undo the collapse, or the reader lands on one row with the button
     they just used unable to bring the tree back. */
  if(d==='.'&&collapsedDirs.has('.')&&matchMedia('(max-width:768px)').matches){foldedByRoot=true;treeMin(true);}});
 el.querySelectorAll('.file[data-id]').forEach(b=>b.onclick=()=>openFile(b.dataset.id,list));
 el.querySelectorAll('.file[data-res]').forEach(b=>b.onclick=()=>openReserved(b.dataset.res,b.dataset.path));}
/* Fold/unfold every folder at once. When they are all already collapsed the
   button expands them; otherwise it collapses them.
   The root is not one of them. Folding it answers "collapse all" with a lone
   `(root)` row and hides the top-level folders — the one thing a reader wants
   left standing after collapsing everything — so the control folds everything
   *inside* the root and opens the root itself. Unfolding clears the whole set,
   root included, so a root closed by hand is still reversible from here. */
function foldable(){return lastFileDirs.filter(d=>d!=='.');}
function syncFoldAll(){const d=foldable(),all=d.length>0&&d.every(x=>collapsedDirs.has(x));
 foldAllBtn.classList.toggle('all-closed',all);foldAllBtn.disabled=d.length===0;
 const lbl=all?'Expand all folders':'Collapse all folders';foldAllBtn.title=lbl;foldAllBtn.setAttribute('aria-label',lbl);}
foldAllBtn.onclick=()=>{const d=foldable();if(!d.length)return;
 if(d.every(x=>collapsedDirs.has(x)))collapsedDirs.clear();
 else{d.forEach(x=>collapsedDirs.add(x));collapsedDirs.delete('.');}
 refreshTree();};
/* What the Indexes tab did, as a filter over the same tree: same rows, fewer of
   them, the structure they sit in intact. Opening a reserved file releases it —
   a reader who has arrived somewhere should not have to undo a filter to see
   where they are. */
const ixBtn=document.getElementById('ftree-ixonly');
function setIxOnly(on){if(ixOnly===on)return;
 ixOnly=on;ixBtn.setAttribute('aria-pressed',String(on));refreshTree();}
ixBtn.onclick=()=>setIxOnly(!ixOnly);
/* Searchable single-select combobox (keyboard-navigable) — one per files filter:
   type and tag. `items` is lazy so counts always reflect the current indexes. */
function makeCombo(name,allLabel,items,onChange){
 const combo=document.getElementById(name+'-combo'), input=document.getElementById(name+'-input'), list=document.getElementById(name+'-list');
 let value=null, active=-1;
 function options(qq){qq=(qq||'').trim().toLowerCase();
  return [{all:true,label:allLabel,n:NODES.length}].concat(items().filter(o=>!qq||o.v.toLowerCase().includes(qq)));}
 function render(qq){list.innerHTML=options(qq).map(o=>{const sel=(o.all&&value===null)||(!o.all&&o.v===value);
   const sw=o.c?`<span class="sw" style="background:${o.c}"></span>`:'';const attr=o.all?'data-all="1"':`data-v="${esc(o.v)}"`;
   return `<li role="option" ${attr} class="opt${sel?' sel':''}">${sw}<span>${esc(o.all?o.label:o.v)}</span><span class="c">${o.n}</span></li>`;}).join('');active=-1;}
 function open(){render(input.value===(value||'')?'':input.value);list.hidden=false;input.setAttribute('aria-expanded','true');}
 function close(){list.hidden=true;input.setAttribute('aria-expanded','false');active=-1;}
 function pick(li){if(!li)return;value=li.dataset.all?null:li.dataset.v;input.value=value||'';combo.classList.toggle('has',!!value);close();onChange();}
 input.addEventListener('focus',open);
 input.addEventListener('input',()=>{render(input.value.trim().toLowerCase());list.hidden=false;input.setAttribute('aria-expanded','true');});
 input.addEventListener('blur',()=>setTimeout(()=>{close();input.value=value||'';},130));
 input.addEventListener('keydown',e=>{const lis=[...list.querySelectorAll('li')];
  if(e.key==='ArrowDown'){e.preventDefault();if(list.hidden)open();active=Math.min(lis.length-1,active+1);}
  else if(e.key==='ArrowUp'){e.preventDefault();active=Math.max(0,active-1);}
  else if(e.key==='Enter'){e.preventDefault();pick(lis[active]||lis[0]);input.blur();return;}
  else if(e.key==='Escape'){close();input.value=value||'';input.blur();return;}
  else return;
  lis.forEach((l,i)=>l.classList.toggle('active',i===active));if(lis[active])lis[active].scrollIntoView({block:'nearest'});});
 list.addEventListener('mousedown',e=>{const li=e.target.closest('li');if(!li)return;e.preventDefault();pick(li);});
 document.getElementById(name+'-clear').addEventListener('click',()=>{value=null;input.value='';combo.classList.remove('has');onChange();input.focus();});
 return {get:()=>value};}
const refreshTree=()=>{ctlBadge();return Promise.all([ getCatalog(),getIndex(),getLogs() ]).then(([ list,dirs,logs ])=>{IXDIRS=dirs;LOGPATHS=logs.map(l=>l.path);renderTree(list);});};
const fileTypeCombo=makeCombo('file-type','All types',()=>catByCount.map(t=>({v:t,n:(TYPES[t]||[]).length,c:color[t]})),refreshTree);
const fileTagCombo=makeCombo('file-tag','All tags',()=>tagsByCount.map(t=>({v:t,n:(TAGS[t]||[]).length})),refreshTree);
/* The reader's graph button. One label for every file: the question is the same
   whatever is open — where is this in the graph? — and wording it per file made
   one action read as three. Only the destination differs, so only that is passed.
   The label itself lives in the markup, where it cannot go stale. */
function fpGraph(go){const fg=document.getElementById('fp-graph');fg.hidden=false;fg.onclick=go;}
function openFile(id,list){fileSel=id;
 /* A concept cannot appear in an Indexes-only list, so opening one releases the
    filter that would hide it — otherwise the reader's selection is invisible and
    they lose their place. Opening a *map* does not release it: that row is right
    there in the list, and dropping a filter the reader set is not a click's
    business. The rule is the filter yields only when it would hide what was just
    opened. */
 if(ixOnly)setIxOnly(false);
 const c=(list||[]).find(x=>x.id===id)||byId[id]||{};
 document.querySelectorAll('.file').forEach(b=>b.classList.toggle('sel',b.dataset.id===id));
 railActive(); /* the rail reads the open file to tell Index from Files */
 const ty=c.type||typeOf[id]||'Untyped';const cc=color[ty]||'#64748b';
 document.getElementById('fp-head').hidden=false;
 document.getElementById('fp-type').innerHTML=`<span class="dot" style="background:${cc}"></span>${esc(ty)}`;
 document.getElementById('fp-title').textContent=c.title||(byId[id]||{}).title||id;
 fpGraph(()=>goToGraph(id));
 const body=document.getElementById('fp-body');body.innerHTML='<p class="loading">loading…</p>';
 getNodeBody(id).then(txt=>{
  const wrap=document.createElement('div');wrap.className='body';renderMarkdown(wrap,txt);body.innerHTML='';body.appendChild(wrap);}).catch(()=>{body.innerHTML='<p class="empty">could not load this file</p>';});}
/* Reserved files read in the preview too: the index map from its payload, the
   log fetched fresh on every click so a just-appended entry shows. */
function openReserved(kind,path){fileSel=path;
 document.querySelectorAll('.file').forEach(b=>b.classList.toggle('sel',b.dataset.path===path));
 railActive(); /* the rail reads the open file to tell Index from Files */
 document.getElementById('fp-head').hidden=false;
 document.getElementById('fp-title').textContent=path;
 const d=dirOfPath(path);
 /* A log is a chronology, not a place in the graph, so the button is not shown
    at all — hidden rather than disabled, because it is never applicable here, not
    merely unavailable now. It was worse than useless: a log's directory is the
    root, so it opened the *root index's* node. */
 if(kind==='index')fpGraph(()=>openMapInGraph(d));
 else document.getElementById('fp-graph').hidden=true;
 const type=document.getElementById('fp-type');
 const body=document.getElementById('fp-body');body.innerHTML='<p class="loading">loading…</p>';
 const done=txt=>{const wrap=document.createElement('div');wrap.className='body';renderMarkdown(wrap,txt);body.innerHTML='';body.appendChild(wrap);};
 if(kind==='index')getIndex().then(dirs=>{const d=dirs.find(x=>x.dir===dirOfPath(path));
  type.textContent=d&&d.synthesized?'directory index · synthesized':'directory index · §8';
  if(d&&d.synthesized){body.innerHTML='<div class="body">'+listingHtml(d.listing)+'</div>';
   body.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>openFile(x.getAttribute('data-go')));}
  else done((d&&d.body)||'');});
 else{type.textContent='update log · §9';
  freshLogs().then(logs=>{const l=logs.find(x=>x.path===path);done((l&&l.content)||'');});}}

