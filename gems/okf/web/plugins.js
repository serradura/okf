// The two Vite plugins web/vite.config.js builds the page's script with.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

// Serves `okf:core`: the parts that still share one scope, joined in the order
// they run into a single module, so every top-level name stays visible to
// every part, as in the one inline script they were cut from. The core's
// imports are in its first part, because a name may be imported once per
// module and the parts are one module.
//
// It also refuses a file under src/js that never reached the bundle: a part
// left out of the list, or a module nothing imports, would otherwise vanish
// from the page with nothing to say so.
export function core({ dir, parts }) {
  // Inside dir, so a relative import from the core resolves beside the parts.
  const id = path.join(dir, "__core__.js");
  return {
    name: "okf-core",
    resolveId(source) {
      return source === "okf:core" ? id : null;
    },
    load(loading) {
      return loading === id ? parts.map((part) => readFileSync(path.join(dir, part), "utf8")).join("") : null;
    },
    generateBundle() {
      const reached = new Set([ ...this.getModuleIds() ].map((module) => path.resolve(module)));
      const missing = readdirSync(dir, { recursive: true })
        .filter((file) => file.endsWith(".js"))
        .filter((file) => !parts.includes(file) && !reached.has(path.join(dir, file)));
      if (missing.length) this.error(`web/src/js has files the page never reaches: ${missing.join(", ")}`);
    },
  };
}

// Rollup hoists every module into the one scope of the built script. Two
// things follow, and this plugin refuses both.
//
// A name a module uses from another resolves whether it was imported or not,
// because both end up in that one scope. So an import list could omit a
// dependency and the page would still work: the imports would stop being a
// true account of what depends on what. Every mention of another module's
// top-level name must be imported. A local that shadows one is refused too —
// this reads names, not scopes, so it fails closed rather than guess.
//
// When two modules declare the same top-level name, Rollup renames one
// (`cy$1`). The browser suite reads the page's globals by name, and a renamed
// one would read as the other. So the built script must declare exactly the
// top-level names its modules do.
export function oneScope() {
  return {
    name: "okf-one-scope",
    generateBundle(_options, bundle) {
      const modules = [ ...this.getModuleIds() ].map((id) => ({ id, ast: this.getModuleInfo(id).ast }));
      const owner = new Map();
      for (const { id, ast } of modules) {
        for (const name of topLevel(ast)) {
          if (owner.has(name)) this.error(`${name} is declared at the top of both ${label(owner.get(name))} and ${label(id)}`);
          owner.set(name, id);
        }
      }

      const unimported = [];
      for (const { id, ast } of modules) {
        const imported = importedNames(ast);
        for (const name of mentions(ast)) {
          const from = owner.get(name);
          if (from && from !== id && !imported.has(name)) unimported.push(`${label(id)} uses ${name} from ${label(from)}`);
        }
      }
      if (unimported.length) this.error(`names used without an import:\n  ${[ ...new Set(unimported) ].join("\n  ")}`);

      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        const built = new Set(topLevel(this.parse(chunk.code)));
        const renamed = [ ...built ].filter((name) => !owner.has(name));
        const lost = [ ...owner.keys() ].filter((name) => !built.has(name));
        if (renamed.length || lost.length) {
          this.error(`the built script's globals differ from its modules' (renamed: ${renamed.join(", ") || "none"}; ` +
                     `missing: ${lost.join(", ") || "none"})`);
        }
      }
    },
  };
}

function label(id) {
  return path.basename(id) === "__core__.js" ? "the core" : path.relative(path.join(import.meta.dirname, "src/js"), id);
}

function topLevel(ast) {
  const names = [];
  for (const node of ast.body) {
    const declaration = node.type === "ExportNamedDeclaration" ? node.declaration : node;
    if (!declaration) continue;
    if (declaration.type === "VariableDeclaration") declaration.declarations.forEach((d) => bound(d.id, names));
    else if ((declaration.type === "FunctionDeclaration" || declaration.type === "ClassDeclaration") && declaration.id) {
      names.push(declaration.id.name);
    }
  }
  return names;
}

function bound(pattern, names) {
  if (!pattern) return;
  if (pattern.type === "Identifier") names.push(pattern.name);
  else if (pattern.type === "ObjectPattern") pattern.properties.forEach((p) => bound(p.type === "RestElement" ? p.argument : p.value, names));
  else if (pattern.type === "ArrayPattern") pattern.elements.forEach((e) => bound(e, names));
  else if (pattern.type === "RestElement") bound(pattern.argument, names);
  else if (pattern.type === "AssignmentPattern") bound(pattern.left, names);
}

function importedNames(ast) {
  return new Set(ast.body.filter((n) => n.type === "ImportDeclaration").flatMap((n) => n.specifiers.map((s) => s.local.name)));
}

// Every identifier that names a binding: not a property key, a member name, a
// label, or a name inside an import or export clause.
function mentions(ast) {
  const names = new Set();
  const visit = (node, parent, key) => {
    if (Array.isArray(node)) return node.forEach((child) => visit(child, parent, key));
    if (!node || typeof node.type !== "string") return;
    if (node.type === "ImportDeclaration" || node.type === "ExportSpecifier") return;
    if (node.type === "Identifier") {
      const keyed = (parent.type === "Property" || parent.type === "MethodDefinition" || parent.type === "PropertyDefinition") &&
                    key === "key" && !parent.computed;
      const member = parent.type === "MemberExpression" && key === "property" && !parent.computed;
      const labelled = /Labeled|Break|Continue/.test(parent.type) && key === "label";
      if (!keyed && !member && !labelled) names.add(node.name);
      return;
    }
    for (const [ childKey, child ] of Object.entries(node)) {
      if (childKey !== "type" && child && typeof child === "object") visit(child, node, childKey);
    }
  };
  visit(ast, {}, null);
  return names;
}
