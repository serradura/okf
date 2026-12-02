/* ── bundles slide-over (⚙): the registry, on the page ───────────────────────
   Choosing which bundle `/` opens used to mean leaving the graph for /b/ — and
   knowing /b/ was there at all. This is the same list, in the same place the
   reader already is.

   It reads GET <MANAGE_ROOT>bundles on every open rather than baking the list
   in: the hub re-reads the registry per request, so an `okf registry rename` in
   another terminal shows the next time the panel is opened. A boot snapshot
   would go stale and say nothing about it.

   Writes POST <MANAGE_ROOT>registry/<verb> with Accept: application/json, so
   the hub answers with the outcome instead of the redirect the /b/ manager's
   forms want. Every gate is the server's; this only renders what it decides.

   No Add. Registering a bundle means naming a filesystem path, a browser cannot
   hand one over (the File System Access API yields an opaque handle, never a
   path, and is Chromium-only), and it is the agent's act anyway. The footer
   says so rather than leaving the absence to be noticed.

   MANAGE_TOKEN is null on a read-only hub, which is what the panel reads to
   decide between offering the menus and explaining why it does not. ── */
(function(){
 if(MANAGE_ROOT===null)return;
 const btn=document.getElementById('btn-ws'),panel=document.getElementById('ws'),ovl=document.getElementById('ws-ovl');
 const list=document.getElementById('ws-list'),sub=document.getElementById('ws-sub'),flash=document.getElementById('ws-flash');
 const foot=document.getElementById('ws-foot');
 if(!btn||!panel)return;
 btn.hidden=false;
 let rows=[],writable=false,hasRegistry=false,editing=null,confirming=null,menuFor=null,flashT=0;

 /* Out of the box while closed (see the CSS): display is restored one frame
    before .open so the slide still animates, and taken away again when the
    slide back has finished — a panel parked off-canvas still widens the page. */
 function open(){
  panel.hidden=false;ovl.hidden=false;btn.setAttribute('aria-expanded','true');
  requestAnimationFrame(()=>panel.classList.add('open'));
  load();}
 function close(){
  panel.classList.remove('open');ovl.hidden=true;btn.setAttribute('aria-expanded','false');
  editing=null;confirming=null;menuFor=null;closeMenu();
  const done=()=>{if(!panel.classList.contains('open'))panel.hidden=true;};
  if(reduce())done(); else setTimeout(done,240);}
 btn.addEventListener('click',()=>panel.classList.contains('open')?close():open());
 document.getElementById('ws-close').addEventListener('click',close);
 ovl.addEventListener('click',close);
 /* Escape peels one layer at a time: an open menu first, then the panel. Closing
    the whole panel out from under an open menu throws away more than was asked
    for, and doing nothing at all — which is what an unguarded `if(!menuFor)`
    does — leaves the reader pressing a key that answers nothing. */
 addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!panel.classList.contains('open'))return;
  if(menuFor){e.stopPropagation();closeMenu();return;}
  close();});

 function load(){
  fetch(MANAGE_ROOT+'bundles',{headers:{'accept':'application/json'}})
   .then(r=>r.json())
   .then(data=>{rows=data.bundles||[];writable=!!data.writable;hasRegistry=!!data.registry;render();})
   .catch(()=>{list.innerHTML='<p class="ws-empty">The bundle list could not be loaded.</p>';});}

 /* Two different reasons there is nothing to change, and they need different
    sentences: a read-only bind names the flag, an ephemeral set names the
    terminal. "No controls" with no explanation is the failure both share. */
 function manageable(){return writable&&hasRegistry&&MANAGE_TOKEN!==null;}
 function note(){
  if(manageable())return '';
  if(!hasRegistry)return '<p class="ws-ro-note">These bundles were named on the command line, so there is no registry to change. '+
   '<code>okf registry set &lt;dir&gt;</code> registers one for good.</p>';
  return '<p class="ws-ro-note">Read-only — this server is bound to an address other than loopback, so nothing here changes '+
   'the registry. Restart it on a loopback bind, without <code>--read-only</code>, or use <code>okf registry</code> in the terminal.</p>';}

 function render(){
  closeMenu();
  sub.textContent=rows.length+' bundle'+(rows.length===1?'':'s')+(hasRegistry?' in the registry':' on this server');
  foot.hidden=!hasRegistry;
  /* An empty list rendering *nothing* reads as a broken page. It is a real
     state — the one a fresh install is in — so it says so and names the way out. */
  if(!rows.length){
   list.innerHTML='<p class="ws-empty">Nothing is registered yet.<br>Register a bundle with <code>okf registry set &lt;dir&gt;</code>.</p>';
   return;}
  list.innerHTML=note()+rows.map(row).join('');
  wire();}

 function row(b){
  const cur=b.mount!==null&&b.mount===SELF_SLUG;
  const pills=(b['default']?'<span class="ws-pill def">default</span>':'')+(cur?'<span class="ws-pill cur">current</span>':'')+
   (b.link?'<span class="ws-pill">via @'+esc(b.link)+'</span>':'');
  /* A row the hub could not load links nowhere, because there is nowhere to
     link — but it is still a row: "where did my bundle go?" is the question it
     exists to answer. */
  /* Named by slug, for the reason the palette rows are: the slug is what
     addresses this bundle, the folder is where it happens to sit. Unlike the
     hub's own /b/ page this row carries no full path, so the folder stays — as
     the fact under the name, and only where it is not the name repeated. */
  const title=b.mount!==null
   ?'<a class="ws-title" href="../'+encodeURIComponent(b.mount)+'/">@'+esc(b.slug)+'</a>'
   :'<span class="ws-title off">@'+esc(b.slug)+'</span>';
  const where=bundleWhere(b);
  const count=b.count===null?'':'<span>'+b.count+' concept'+(b.count===1?'':'s')+'</span>';
  const body='<div class="ws-row-main"><div class="ws-t">'+title+pills+'</div>'+
   '<div class="ws-meta">'+(where?'<span class="ws-where">'+esc(where)+'</span>':'')+count+
   '<span class="ws-health '+esc(b.health)+'">'+esc(b.word)+'</span></div>'+
   (editing===b.slug?edit(b):'')+(confirming===b.slug?confirm(b):'')+'</div>';
  /* No menu on a linked row: the registry that owns it is another file, so
     rename/remove/default are refused there and offering them here would be a
     menu of three errors. It is listed, opened and searched like any other. */
  return '<div class="ws-row" data-slug="'+esc(b.slug)+'">'+body+(manageable()&&!b.link?menuBtn(b):'')+'</div>';}

 function menuBtn(b){
  return '<button class="ws-menu-btn" type="button" aria-haspopup="true" aria-expanded="false" '+
   'aria-label="Actions for @'+esc(b.slug)+'" data-menu="'+esc(b.slug)+'">'+
   '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r=".9" fill="currentColor" stroke="none"/>'+
   '<circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/>'+
   '<circle cx="19" cy="12" r=".9" fill="currentColor" stroke="none"/></svg></button>';}

 function edit(b){
  return '<div class="ws-edit"><input class="field ws-slug-edit" value="'+esc(b.slug)+'" '+
   'aria-label="New name for @'+esc(b.slug)+'" data-edit="'+esc(b.slug)+'">'+
   '<button class="btn-sm primary" type="button" data-save="'+esc(b.slug)+'">Save</button>'+
   '<button class="btn-sm" type="button" data-cancel="1">Cancel</button></div>'+
   '<div class="ws-hint">Lowercase letters, numbers and hyphens. The folder is not touched.</div>';}

 function confirm(b){
  return '<div class="ws-confirm"><p>Remove <code>@'+esc(b.slug)+'</code> from the registry? '+
   'The folder stays where it is — only this server stops listing it.</p>'+
   '<div class="crow"><button class="btn-sm primary" type="button" data-remove="'+esc(b.slug)+'">Remove</button>'+
   '<button class="btn-sm" type="button" data-cancel="1">Cancel</button></div></div>';}

 /* The menu is appended to the panel rather than to the row, so a row with no
    height left cannot clip it and no row needs overflow:visible to be usable. */
 function openMenu(slug,anchor){
  closeMenu();
  const b=rows.filter(r=>r.slug===slug)[0];if(!b)return;
  const isDefault=!!b['default'];
  const el=document.createElement('div');
  el.className='ws-menu';el.setAttribute('role','menu');
  el.innerHTML='<button type="button" data-act="default"'+(isDefault||b.mount===null?' disabled':'')+'>'+
    (isDefault?'Already the default':'Make default')+'</button>'+
   '<button type="button" data-act="rename">Rename…</button>'+
   '<div class="sep"></div>'+
   '<button type="button" class="danger" data-act="remove">Remove…</button>';
  panel.appendChild(el);
  const a=anchor.getBoundingClientRect(),p=panel.getBoundingClientRect();
  el.style.top=(a.bottom-p.top+4)+'px';
  el.style.right=(p.right-a.right)+'px';
  anchor.setAttribute('aria-expanded','true');
  menuFor=slug;
  el.addEventListener('click',e=>{
   const item=e.target.closest('button[data-act]');if(!item||item.disabled)return;
   const act=item.dataset.act;closeMenu();
   if(act==='default')post('default',{slug:slug});
   else if(act==='rename'){editing=slug;confirming=null;render();focusEdit();}
   else{confirming=slug;editing=null;render();}});}
 function closeMenu(){
  const el=panel.querySelector('.ws-menu');if(el)el.remove();
  const open=panel.querySelector('.ws-menu-btn[aria-expanded=true]');if(open)open.setAttribute('aria-expanded','false');
  menuFor=null;}

 function focusEdit(){const f=list.querySelector('.ws-slug-edit');if(f){f.focus();f.select();}}

 function wire(){
  list.querySelectorAll('.ws-menu-btn').forEach(b=>b.addEventListener('click',e=>{
   e.stopPropagation();
   const slug=b.dataset.menu;
   if(menuFor===slug){closeMenu();return;}
   openMenu(slug,b);}));
  list.querySelectorAll('[data-cancel]').forEach(b=>b.addEventListener('click',()=>{editing=null;confirming=null;render();}));
  list.querySelectorAll('[data-save]').forEach(b=>b.addEventListener('click',()=>save(b.dataset.save)));
  list.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>post('remove',{slug:b.dataset.remove})));
  list.querySelectorAll('.ws-slug-edit').forEach(f=>f.addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();save(f.dataset.edit);}
   else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();editing=null;render();}}));}
 panel.addEventListener('click',e=>{if(!e.target.closest('.ws-menu')&&!e.target.closest('.ws-menu-btn'))closeMenu();});

 function save(slug){
  const f=list.querySelector('.ws-slug-edit');if(!f)return;
  post('rename',{slug:slug,to:f.value});}

 function post(verb,params){
  const body=new URLSearchParams();
  Object.keys(params).forEach(k=>body.append(k,params[k]));
  body.append('token',MANAGE_TOKEN);
  fetch(MANAGE_ROOT+'registry/'+verb,{method:'POST',headers:{
    'accept':'application/json','content-type':'application/x-www-form-urlencoded'},body:body.toString()})
   .then(r=>r.json().then(d=>({ok:r.ok,data:d})))
   .then(res=>{
    editing=null;confirming=null;
    say(res.ok?res.data.message:res.data.error,!res.ok);
    /* Re-read rather than patch the row in place: a write rebuilds the hub's
       whole set, so the list after it is the server's answer, not a guess. */
    load();})
   .catch(()=>{say('That change could not be sent.',true);});}

 function say(message,bad){
  flash.textContent=message||'';flash.classList.toggle('err',!!bad);flash.hidden=!message;
  clearTimeout(flashT);flashT=setTimeout(()=>{flash.hidden=true;},6000);}
})();

