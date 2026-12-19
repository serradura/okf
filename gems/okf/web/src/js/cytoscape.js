/* ── Cytoscape ── */
import { cvar } from "./payload.js";
export function styleSheet(){const ink=cvar('--ink'),halo=cvar('--canvas'),edge=cvar('--edge');
 return [
  {selector:'node',style:{'background-color':'data(c)','label':'data(title)','color':ink,'font-family':'Poppins,sans-serif',
   'font-size':10,'font-weight':500,'text-wrap':'wrap','text-max-width':120,'text-valign':'bottom','text-margin-y':5,
   'text-outline-width':2.5,'text-outline-color':halo,'min-zoomed-font-size':7,'border-width':0,'width':'data(sz)','height':'data(sz)'}},
  {selector:'edge',style:{'width':1.2,'line-color':edge,'target-arrow-color':edge,'target-arrow-shape':'triangle','arrow-scale':.8,'curve-style':'bezier','opacity':.8}},
  /* A folder node and a map node are the same thing twice over — clicking
     either opens that directory's index — so they converge on one look instead
     of parting by mode: an accent square, never a concept's circle, with the
     edges into it dashed. Colour separates *kinds* here, not modes; a directory
     is not a concept and should not read as one. */
  {selector:'node.dir,node.ix',style:{'shape':'round-rectangle','background-color':cvar('--accent'),'background-opacity':.9,
   'font-size':9.5,'font-weight':700,'color':cvar('--ink')}},
  {selector:'edge.tree',style:{'width':1.1,'opacity':.7,'line-style':'dashed','target-arrow-shape':'none'}},
  /* what separates the two maps is authorship, not hue: a directory the bundle
     only implies is hollow and dashed, which is the same "not really there"
     the dashed edges say. */
  /* authorship still shows as form: a map nobody wrote is hollow and dashed */
  {selector:'node.ix-syn',style:{'background-color':cvar('--faint'),'background-opacity':.2,'color':cvar('--muted'),
   'border-width':1.5,'border-color':cvar('--faint'),'border-style':'dashed'}},
  /* A dash carries roughly half the ink of a solid line of the same weight, so
     matching a plain edge's opacity is not the same as matching its presence —
     these read fainter at equal numbers, and at .5 they were invisible in light
     mode. They sit *above* a plain edge now (.85 vs .8) to land level with it. */
  {selector:'edge.ixe',style:{'width':1.1,'opacity':.85,'line-style':'dashed','line-color':cvar('--edge'),'target-arrow-shape':'none'}},
  {selector:'edge.ixe-syn',style:{'opacity':.55}},
  {selector:'edge.linkhid',style:{'display':'none'}},
  {selector:':parent',style:{'background-color':cvar('--ink'),'background-opacity':0.05,'border-width':1,'border-color':cvar('--edge'),'shape':'round-rectangle','padding':26,'label':'data(label)','color':cvar('--ink'),'font-size':13,'font-weight':600,'text-valign':'top','text-halign':'center','text-margin-y':-8,'min-zoomed-font-size':0,'text-outline-width':3,'text-outline-color':cvar('--canvas')}},
  /* ── state, last so it outranks every look above ──
     Cytoscape resolves equal-specificity selectors by array order, so a base
     rule declared after `.dim` beats it. `edge.tree` and `edge.ixe` each set
     their own opacity, which meant neither ever dimmed: a map's dashed edges
     sat at half opacity across the whole graph, and selecting one emphasised
     nothing. Dim and highlight are states, not looks — they go last. */
  {selector:'.dim',style:{'opacity':.1}},
  {selector:'.hl',style:{'border-width':3,'border-color':cvar('--accent')}}
 ];}
/* Only the floor for a graph that already fits. "Far enough out to see
   everything" is not a constant — a big bundle, especially clustered by area
   where cose spreads the compound boxes wide, needs to go well below this, and
   a floor above the fitting zoom puts the whole picture out of reach, fit
   button included. relaxZoom() lowers it to follow anything bigger. */
export const MIN_ZOOM=.2;
