/* ── theme / fullscreen ── */
const btnTheme=document.getElementById('btn-theme');
function setTheme(t){root.setAttribute('data-theme',t);try{localStorage.setItem('okf-theme',t);}catch(e){}
 btnTheme.setAttribute('aria-label',t==='dark'?'Switch to light theme':'Switch to dark theme');applyCyTheme();rethemeMermaid();}
btnTheme.onclick=()=>setTheme(isDark()?'light':'dark');
const appEl=document.getElementById('app'), btnFull=document.getElementById('btn-full');
const fsOn=()=>document.fullscreenElement===appEl;
btnFull.onclick=()=>{if(fsOn())document.exitFullscreen();else if(appEl.requestFullscreen)appEl.requestFullscreen();};
document.addEventListener('fullscreenchange',()=>btnFull.setAttribute('aria-pressed',String(fsOn())));

