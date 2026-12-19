/* ── log payload (the §9 history) — read by the Files view's log entries ── */
import { EMBED, LOG_ENDPOINT } from "./payload.js";
let LOGS=null;
export function getLogs(){return LOGS||(LOGS=EMBED?Promise.resolve(EMBED.logs):fetch(LOG_ENDPOINT).then(r=>r.json()).then(d=>d.logs));}
/* A log is the one payload that grows while the page is open, so every door
   that shows one reads it fresh. They come here rather than clearing LOGS
   themselves: this module is the only one that writes it. */
export function freshLogs(){LOGS=null;return getLogs();}
