/* ── mobile: the rail as a drawer, the topbar controls as a sheet, and a
   one-time "best on desktop" note ── */
import { hello2Done, fitGraph, unfoldRoot, treeMin } from "okf:core";
(function(){
 const app=document.getElementById('app'),menuBtn=document.getElementById('btn-menu'),bk=document.getElementById('nav-bk');
 const navSet=o=>{app.classList.toggle('nav-open',o);bk.hidden=!o;menuBtn.setAttribute('aria-expanded',o?'true':'false');};
 /* ⚙ folds the whole tools row — search plus the active view's controls — into
    a sheet under the bar, so the bar itself is just ☰ · title · ⚙ */
 const ctl=document.getElementById('btn-controls');
 const ctlSet=o=>{app.classList.toggle('controls-open',o);if(ctl)ctl.setAttribute('aria-expanded',o?'true':'false');};
 if(ctl)ctl.addEventListener('click',()=>ctlSet(!app.classList.contains('controls-open')));
 /* opening the Filters panel from the sheet folds the sheet — it sits above
    the panel and would cover the panel's own header (Reset, ✕) */
 const bf=document.getElementById('btn-filters');
 if(bf)bf.addEventListener('click',()=>ctlSet(false));
 menuBtn.addEventListener('click',()=>navSet(!app.classList.contains('nav-open')));
 menuBtn.addEventListener('click',hello2Done);
 bk.addEventListener('mousedown',()=>navSet(false));
 document.getElementById('rail').addEventListener('click',e=>{if(e.target.closest('.rail-item,.btn')){navSet(false);ctlSet(false);}});
 /* the initial layout runs before the viewport settles (fonts, window chrome,
    a phone's address bar), which can leave the graph tiny — on any screen. Fit
    once after load (past the canvas ResizeObserver's 240ms debounce) and again
    on rotation. Deep links are left alone: ?select/#hash center their own
    node, ?layout re-runs a layout with its own fit, and ?view starts with the
    canvas hidden (fitting a 0-width canvas would clamp to min-zoom). */
 const qs=location.search;
 const deepLinked=qs.indexOf('select=')>=0||qs.indexOf('layout=')>=0||qs.indexOf('view=')>=0||location.hash.length>1;
 if(!deepLinked&&typeof fitGraph==='function'){
  addEventListener('load',()=>setTimeout(fitGraph,400));
  addEventListener('orientationchange',()=>setTimeout(fitGraph,450));
 }
 /* files view: the stacked list collapses to its header — picking a file hands
    the screen to the reader, the filter toggle brings the list back */
 const fgridEl=document.querySelector('.files-grid'),ftmin=document.getElementById('ftree-min');
 if(fgridEl&&ftmin){
  ftmin.addEventListener('click',()=>{const on=!fgridEl.classList.contains('tree-min');
   if(!on)unfoldRoot();
   treeMin(on);});
  document.getElementById('ftree-list').addEventListener('click',e=>{
   if(e.target.closest('.file')&&matchMedia('(max-width:768px)').matches)treeMin(true);});
  const ix=document.getElementById('ftree-ixonly');
  if(ix)ix.addEventListener('click',()=>treeMin(false));
 }
})();

