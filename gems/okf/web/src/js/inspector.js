/* ── inspector ── */
export const gbody=document.querySelector('.graph-body'), sideBody=document.getElementById('side-body');
const btnPanel=document.getElementById('btn-panel'), sideWiden=document.getElementById('side-widen');
/* The inspector can have a stand-in. On a touch-sized viewport the preview card
   (concept-preview.js) shows what this panel would, and registers here once it
   has booted. While its active() holds, each door that would fill or raise
   #side hands the call to it: select and centerOn (trust.js), showDir and
   showLog (splitters.js), and openPanel and setSide below. It is read at call
   time, so a call made before the card boots, or at a desktop width, takes the
   inspector's own path. */
let registeredStandIn=null;
export function setStandIn(s){registeredStandIn=s;}
export function standIn(){return registeredStandIn&&registeredStandIn.active()?registeredStandIn:null;}
export function setSide(s){if(standIn())s='hidden';gbody.setAttribute('data-side',s);btnPanel.setAttribute('aria-pressed',String(s!=='hidden'));
 sideWiden.setAttribute('aria-pressed',String(s==='wide'));
 sideWiden.querySelector('.wide').style.display=s==='wide'?'none':'block';
 sideWiden.querySelector('.narrow').style.display=s==='wide'?'block':'none';}
export function openPanel(){if(standIn())return false;if(gbody.getAttribute('data-side')!=='hidden')return false;setSide('default');return true;}
btnPanel.onclick=()=>setSide(gbody.getAttribute('data-side')==='hidden'?'default':'hidden');
document.getElementById('side-close').onclick=()=>setSide('hidden');
sideWiden.onclick=()=>setSide(gbody.getAttribute('data-side')==='wide'?'default':'wide');
/* The inspector boots hidden on every screen (data-side="hidden" in the markup,
   so the graph lays out at full width) — the first node select opens it via
   openPanel. This sync just points the header buttons at that initial state. */
setSide('hidden');
