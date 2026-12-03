/* ── first visit ──
   The graph is the first impression and stays that way. What it cannot say on
   its own is that the bundle has an index — the one page an author wrote to be
   read first — so a note says it once, and never again. Landing on the index
   instead was the other way to solve this; it only read well on a wide window,
   and cost every visitor the view that makes a bundle legible at a glance.
   The wording is written for a finger, because a phone is where a newcomer is
   least oriented and where "click" means nothing. */
import { readIndex } from "okf:core";
try{if(!localStorage.getItem('okf-hello')){
 const h=document.getElementById('hello');h.hidden=false;
 /* the canvas hint says the same three gestures the note just said, so it
    stands down while the note is up rather than repeating it alongside */
 const gh=document.querySelector('.ghint');if(gh)gh.style.visibility='hidden';
 const close=()=>{h.hidden=true;if(gh)gh.style.visibility='';try{localStorage.setItem('okf-hello','1');}catch(err){}};
 document.getElementById('hello-x').addEventListener('click',close);
 document.getElementById('hello-go').addEventListener('click',()=>{close();readIndex();});
}}catch(err){}

