/* The page entry, in the order the page runs: the core, and through its
   imports every module it reads, then what runs after it. The section map is
   at the top of payload.js, which runs first. */
import "okf:core";
import "./mobile.js";
import "./keyboard.js";
import "./deep-links.js";
import "./first-visit.js";
import "./hello.js";
