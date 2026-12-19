/* ── file-tree mode: folders become nodes and the only edges are folder→child,
   so the picture is the acyclic files-and-folders tree, not the link graph. ── */
let treeMode=false;const btnTree=document.getElementById('btn-tree');
const DIR='dir::';
function setTree(on){if(on===treeMode)return;if(on&&clustered)setClustered(false);
 treeMode=on;btnTree.setAttribute('aria-pressed',String(on));layoutSel.disabled=on;btnCluster.disabled=on;
 btnIx.disabled=on;if(on&&ixNodes)setIxNodes(false,false);
 if(on){
  const dirs=new Set(['']);
  NODES.forEach(n=>{const parts=n.id.split('/');for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join('/'));});
  cy.batch(()=>{
   cy.add([...dirs].map(d=>({group:'nodes',classes:'dir',
    data:{id:DIR+d,title:d?d.split('/').pop()+'/':BUNDLE,c:cvar('--accent'),sz:d?20:28}})));
   [...dirs].forEach(d=>{if(!d)return;const p=d.split('/').slice(0,-1).join('/');
    cy.add({group:'edges',classes:'tree',data:{id:'tree::'+d,source:DIR+p,target:DIR+d}});});
   NODES.forEach(n=>{const p=n.id.split('/').slice(0,-1).join('/');
    cy.add({group:'edges',classes:'tree',data:{id:'tree::n::'+n.id,source:DIR+p,target:n.id}});});
   cy.edges().not('.tree').addClass('linkhid');
   cy.elements().removeClass('dim hl');});
  /* Layered tree: root on top, folders as branches, files as leaves.
     animate:false — the freshly added folder nodes have no positions yet, and
     an animated run from (0,0) is unreliable; cut to the tree and fit. */
  cy.layout({name:'breadthfirst',directed:true,roots:cy.getElementById(DIR),animate:false,padding:40,spacingFactor:1.6,avoidOverlap:true}).run();
  fitGraph();
 }else{
  cy.batch(()=>{cy.edges('.tree').remove();cy.nodes('.dir').remove();cy.edges().removeClass('linkhid');});
  runLayout(layoutSel.value);}}
btnTree.onclick=()=>setTree(!treeMode);
