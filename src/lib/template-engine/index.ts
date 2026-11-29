/**
 * The templating engine: template definitions as data, and the rules that
 * turn a definition and a document's values into something to render.
 *
 * This core is pure TypeScript with no app imports (enforced by lint), so
 * the browser, the server and the seed scripts all run the same code. See
 * `docs/template-engine.md`.
 */
export * from "./capabilities";
export * from "./fields";
export * from "./ids";
export * from "./layout";
export * from "./resolve";
export * from "./roles";
export * from "./schema/block";
export * from "./schema/branding";
export * from "./schema/definition";
export * from "./schema/document-type";
export * from "./schema/field";
export * from "./schema/resolved";
export * from "./schema/snapshot";
export * from "./schema/theme";
export * from "./schema/values";
export * from "./validate";
export * from "./version";
