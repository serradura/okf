/* The page entry, in the order the page runs: the core, and through its
   imports every module it reads, then what runs after it. The section map is
   at the top of payload.js, which runs first.

   The order after the core is the order the parts ran in when they were in
   it, and one pair depends on it: the touch card registers its Esc listener
   before the keyboard does (concept-preview.js says why). */
import "okf:core";
import "./concept-preview.js";
import "./mobile.js";
import "./keyboard.js";
import "./deep-links.js";
import "./first-visit.js";
import "./hello.js";
