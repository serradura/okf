/* ── lib/dirs: a concept id read as a directory path ── (pure, see lib/html) */
/* A concept's directory — the whole path, "." at the root — mirroring the
   `dir` every catalog row carries. This used to be `areaOf`, the *first path
   segment* only: a word the OKF spec never uses, and a projection that made
   nested clustering impossible because everything below level one was already
   thrown away before the boxes were drawn. */
export const dirOf=id=>{const i=id.lastIndexOf('/');return i<0?'.':id.slice(0,i);};
export const dirDepth=d=>d==='.'?0:d.split('/').length;
export const dirTrunc=(d,n)=>d==='.'?'.':d.split('/').slice(0,n).join('/');
export const dirParent=d=>{const i=d.lastIndexOf('/');return i<0?null:d.slice(0,i);};
/* The one rule `okf --dir` uses, verbatim: a directory names itself and
   everything beneath it. "." needs no special case — nothing starts with "./",
   so the root selects only what lives directly in it. */
export const underDir=(d,path)=>d===path||d.indexOf(path+'/')===0;
/* `.` is the data; `(root)` is what a human reads. A box caption is the last
   segment — a full path on every nested box would bury the picture in text. */
export const dirLabel=d=>d==='.'?'(root)':d.split('/').pop()+'/';
