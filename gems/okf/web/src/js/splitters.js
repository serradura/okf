/* ── drag-resize splitters: inspector + files tree (persisted; dblclick resets) ── */
function splitter(handle,host,cssVar,key,widthAt,opts){opts=opts||{};
 /* restore clamped to the current viewport — a width dragged on a desktop
    must not swallow a phone screen */
 try{const w=parseInt(localStorage.getItem(key),10);
  if(w)host.style.setProperty(cssVar,Math.min(w,Math.round(innerWidth*.7))+'px');}catch(e){}
 handle.addEventListener('pointerdown',e=>{e.preventDefault();
  if(opts.onStart)opts.onStart();
  try{handle.setPointerCapture(e.pointerId);}catch(err){}
  handle.classList.add('dragging');host.classList.add('side-drag');
  let lastW=0,raf=false;
  /* Track the drag on window so it keeps working even where pointer capture
     is unavailable — the pointer leaves the 7px handle on the first frame. */
  const move=ev=>{lastW=Math.round(widthAt(ev));host.style.setProperty(cssVar,lastW+'px');
   if(opts.onMove&&!raf){raf=true;requestAnimationFrame(()=>{raf=false;opts.onMove();});}};
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
   handle.classList.remove('dragging');host.classList.remove('side-drag');
   if(opts.onEnd)opts.onEnd();
   if(lastW){try{localStorage.setItem(key,String(lastW));}catch(e){}}};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);});
 handle.addEventListener('dblclick',()=>{host.style.removeProperty(cssVar);
  try{localStorage.removeItem(key);}catch(e){}
  if(opts.onEnd)opts.onEnd();});}
const clampW=(v,lo,hi)=>Math.min(Math.max(v,lo),hi);
splitter(document.getElementById('side-resizer'),gbody,'--side-w-user','okf-side-w',
 ev=>{const r=gbody.getBoundingClientRect();return clampW(r.right-ev.clientX,280,r.width*.8);},
 {onStart:()=>{if(gbody.getAttribute('data-side')==='wide')setSide('default');},
  onMove:()=>cy.resize(),onEnd:()=>cy.resize()});
const fgrid=document.querySelector('.files-grid');
splitter(document.getElementById('ftree-resizer'),fgrid,'--ftree-w','okf-ftree-w',
 ev=>{const r=fgrid.getBoundingClientRect();return clampW(ev.clientX-r.left,220,r.width*.55);});
/* The count belongs in the eyebrow: how connected a concept is, is the first
   thing the section answers, and it answers it before the list is read. The
   title carries a title attribute because .rt truncates — the panel resizes,
   but the tooltip means a narrow one never hides a name outright. */
export function relList(t,arr){if(!arr.length)return'';
 const row=id=>{const ty=typeOf[id]||'Untyped', ti=(byId[id]||{}).title||id;
  return `<a data-go="${esc(id)}" title="${esc(ti)}"><span class="dot" style="background:${color[ty]||'#64748b'}"></span><span class="rt">${esc(ti)}</span><span class="ty">${esc(ty)}</span></a>`;};
 return `<div class="rel"><h4>${t}<span class="c">${arr.length}</span></h4><div class="rellist">${arr.map(row).join('')}</div></div>`;}
/* Markdown links inside the inspector are GitHub-style relative file paths;
   there is no route for them here, so a plain click 404s the whole page.
   Resolve them against the open concept and navigate in-app instead; external
   links open in a new tab; anything unresolvable is disabled, never a 404. */
let shownId=null;
/* Every directory that holds a concept — the sync existence check for links
   that point at a directory or its index rather than at a concept file. */
const DIRSET=new Set();
NODES.forEach(n=>{const parts=n.id.split('/');for(let i=1;i<parts.length;i++)DIRSET.add(parts.slice(0,i).join('/'));});
/* A markdown href resolves to a concept ({id}) or to the authored layer
   ({res:{kind:'index',dir}} / {res:{kind:'log',path}}) — or to null (dead).
   Directory links (`model/`, `/`) count as that directory's index. */
function resolveTarget(href,baseId){let p=href.split('#')[0].split('?')[0];if(!p)return null;
 try{p=decodeURIComponent(p);}catch(e){}
 const out=p.charAt(0)==='/'?[]:(baseId?baseId.split('/').slice(0,-1):[]);
 for(const s of p.replace(/^\//,'').split('/')){if(!s||s==='.')continue;if(s==='..'){out.pop();continue;}out.push(s);}
 const path=out.join('/');
 const id=path.replace(/\.md$/i,'');
 if(byId[id])return {id:id};
 if(/(^|\/)index\.md$/i.test(path))return {res:{kind:'index',dir:dirOfPath(path)}};
 if(/(^|\/)log\.md$/i.test(path))return {res:{kind:'log',path:path}};
 if(path===''||DIRSET.has(path))return {res:{kind:'index',dir:path===''?'.':path}};
 return null;}
function interceptMdLinks(container,baseIdOf,go,goRes){container.addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(!a||!container.contains(a)||a.hasAttribute('data-go'))return;
 const href=a.getAttribute('href')||'';
 if(/^[a-z][a-z0-9+.-]*:/i.test(href)||href.indexOf('//')===0){e.preventDefault();window.open(a.href,'_blank','noopener');return;}
 e.preventDefault();if(href.charAt(0)==='#')return;
 const t=resolveTarget(href,baseIdOf());
 if(t&&t.id)go(t.id);
 else if(t&&t.res&&goRes)goRes(t.res);
 else{a.classList.add('dead');a.title='not a file in this bundle';}});}
const ixPathOf=dir=>dir==='.'?'index.md':dir+'/index.md';
interceptMdLinks(sideBody,()=>shownId,select,r=>r.kind==='index'?showDir(r.dir):showLog(r.path));
interceptMdLinks(document.getElementById('fp-body'),()=>fileSel,id=>openFile(id),
 r=>openReserved(r.kind,r.kind==='index'?ixPathOf(r.dir):r.path));
/* Clicking a folder node (tree mode) or an area box (cluster mode) opens that
   directory's §8 index entry in the inspector: the authored map when one
   exists, the synthesized listing when not. */
function showDir(dir){const p=standIn();if(p)return p.showDir(dir);getIndex().then(dirs=>{const d=dirs.find(x=>x.dir===dir);if(!d)return;
 const opened=openPanel();sideBody.scrollTop=0;
 shownId=d.dir==='.'?'index':d.dir+'/index'; /* pseudo-id: relative links in the map resolve against its directory */
 const label=d.dir==='.'?BUNDLE:d.dir+'/';
 const types=Object.entries(d.types||{}).map(([t,n])=>esc(t||'Untyped')+' '+n).join(' · ');
 sideBody.innerHTML=`<span class="type">${d.present?'index.md':'no index.md · synthesized'}</span>
  <h2 class="title">${esc(label)}</h2>
  <div class="desc">${d.count} concept${d.count===1?'':'s'}${types?' · '+types:''}</div>
  <div class="body" id="dir-body"></div>`;
 if(d.present)renderMarkdown(document.getElementById('dir-body'),d.body||'');
 else document.getElementById('dir-body').innerHTML=listingHtml(d.listing);
 sideBody.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>select(a.getAttribute('data-go')));
 if(opened)requestAnimationFrame(()=>cy.resize());});}
/* A log.md link opens the history in the inspector, fetched fresh. */
function showLog(path){const p=standIn();if(p)return p.showLog(path);freshLogs().then(logs=>{const l=logs.find(x=>x.path===path);if(!l)return;
 const opened=openPanel();sideBody.scrollTop=0;
 shownId=path.replace(/\.md$/,'');
 sideBody.innerHTML=`<span class="type">update log · §9</span><h2 class="title">${esc(path)}</h2><div class="body" id="dir-body"></div>`;
 renderMarkdown(document.getElementById('dir-body'),l.content||'');
 if(opened)requestAnimationFrame(()=>cy.resize());});}
