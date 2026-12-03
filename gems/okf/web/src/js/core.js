/* ═══ the core ═════════════════════════════════════════════════════════════
   The parts web/vite.config.js lists after this one still share one scope.
   They read each other's top-level names, and some reassign them —
   concept-preview wraps six functions declared in other parts and bumps
   trust's camera counter, and mobile writes files' foldedByRoot — which an ES
   module import cannot do. So they are joined into one module, and this is its
   import list: one list, because a name may be imported only once per module.

   Everything the core takes from the modules around it is named here, and the
   build refuses a name used without its import (web/plugins.js), so this list
   stays a true account of what the core depends on.
   ═════════════════════════════════════════════════════════════════════════ */
import {
  NODES, EDGES, TYPES, TAGS, EDGE_CUT, BUNDLE, LAYOUT, OPEN_IN_MAP, EMBED,
  NODE_ENDPOINT, META_ENDPOINT, CATALOG_ENDPOINT, LOG_ENDPOINT,
  SIBLINGS, SELF_SLUG, HUB_PATH, SEARCH_ENDPOINT, MANAGE_ROOT, MANAGE_TOKEN,
  FT_FIELDS, descOf, root, byId, outL, inL, typeOf, tagsOf, types, color, szOf,
  cvar, isDark, reduce, bundleWhere,
} from "./payload.js";
import { esc } from "./lib/html.js";
import { dirOf, dirDepth, dirTrunc, dirParent, underDir, dirLabel } from "./lib/dirs.js";
import { isExpired, foldStatus, statusSlug, statusChip, showsTrust, trustChip, genChip } from "./lib/status.js";
import { styleSheet, MIN_ZOOM } from "./cytoscape.js";
import { loadMermaid, renderMarkdown, rethemeMermaid } from "./mermaid.js";
import { getIndex, listingHtml } from "./map-payload.js";
