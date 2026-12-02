/* ── log payload (the §9 history) — read by the Files view's log entries ── */
let LOGS=null;
function getLogs(){return LOGS||(LOGS=EMBED?Promise.resolve(EMBED.logs):fetch(LOG_ENDPOINT).then(r=>r.json()).then(d=>d.logs));}

