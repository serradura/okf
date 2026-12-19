/* ── fullscreen diagram viewer — Panzoom (lazy, like Mermaid): click a rendered
   diagram to inspect it full screen; drag pans, wheel or pinch zooms. ── */
let _panzoom=null;
function loadPanzoom(){return _panzoom||(_panzoom=loadScript('https://cdn.jsdelivr.net/npm/@panzoom/panzoom@4.6.2/dist/panzoom.min.js','sha384-irdz3GZoyr9anVd5nSLy63Z39tLtMTNQFFKxhx/KM08C8NkKpZre6M/m4QCUeeB3').then(()=>window.Panzoom));}
export const dgv=document.getElementById('dgv'),dgvStage=document.getElementById('dgv-stage'),dgvPan=document.getElementById('dgv-pan');
let dgvPz=null,dgvBack=null,dgvSeq=0;
function openDiagram(m){const src=m.dataset.src;if(!src||!m.querySelector('svg'))return;
 /* re-render from source rather than cloning the inline svg — mermaid scopes
    the styles it embeds to the svg's id, so a clone would lose its colors */
 Promise.all([ loadPanzoom(), loadMermaid() ]).then(all=>
  all[1].render('dgv-mmd-'+(++dgvSeq),src).then(out=>{
   dgvPan.innerHTML=out.svg;
   const c=dgvPan.querySelector('svg'),vb=c.viewBox&&c.viewBox.baseVal;
   const w=(vb&&vb.width)||800,h=(vb&&vb.height)||500;
   c.style.maxWidth='none';c.setAttribute('width',w);c.setAttribute('height',h);
   dgvBack=m;dgv.hidden=false;
   const fit=Math.min((innerWidth-48)/w,(innerHeight-96)/h,2);
   dgvPz=Panzoom(dgvPan,{maxScale:10,minScale:.1,startScale:fit,canvas:true,step:.2});
   document.getElementById('dgv-close').focus();
  })).catch(()=>{});}
export function closeDiagram(){if(dgv.hidden)return;
 if(dgvPz){dgvPz.destroy();dgvPz=null;}
 dgv.hidden=true;dgvPan.innerHTML='';
 if(dgvBack){try{dgvBack.focus();}catch(e){}dgvBack=null;}}
dgvStage.addEventListener('wheel',e=>{if(dgvPz)dgvPz.zoomWithWheel(e);},{passive:false});
dgvStage.addEventListener('dblclick',()=>{if(dgvPz)dgvPz.reset();});
document.getElementById('dgv-in').onclick=()=>{if(dgvPz)dgvPz.zoomIn();};
document.getElementById('dgv-out').onclick=()=>{if(dgvPz)dgvPz.zoomOut();};
document.getElementById('dgv-reset').onclick=()=>{if(dgvPz)dgvPz.reset();};
document.getElementById('dgv-close').onclick=closeDiagram;
document.addEventListener('click',e=>{const m=e.target.closest&&e.target.closest('.mermaid');if(m&&!dgv.contains(e.target))openDiagram(m);});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('mermaid')){e.preventDefault();openDiagram(e.target);}});

