/* ── inspector ── */
const gbody=document.querySelector('.graph-body'), sideBody=document.getElementById('side-body');
const btnPanel=document.getElementById('btn-panel'), sideWiden=document.getElementById('side-widen');
function setSide(s){gbody.setAttribute('data-side',s);btnPanel.setAttribute('aria-pressed',String(s!=='hidden'));
 sideWiden.setAttribute('aria-pressed',String(s==='wide'));
 sideWiden.querySelector('.wide').style.display=s==='wide'?'none':'block';
 sideWiden.querySelector('.narrow').style.display=s==='wide'?'block':'none';}
function openPanel(){if(gbody.getAttribute('data-side')!=='hidden')return false;setSide('default');return true;}
btnPanel.onclick=()=>setSide(gbody.getAttribute('data-side')==='hidden'?'default':'hidden');
document.getElementById('side-close').onclick=()=>setSide('hidden');
sideWiden.onclick=()=>setSide(gbody.getAttribute('data-side')==='wide'?'default':'wide');
/* The inspector boots hidden on every screen (data-side="hidden" in the markup,
   so the graph lays out at full width) — the first node select opens it via
   openPanel. This sync just points the header buttons at that initial state. */
setSide('hidden');
