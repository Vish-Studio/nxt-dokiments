/**
 * Bridges from the catalog and documents as they were before the engine.
 * Nothing here changes stored data; old documents are converted each time
 * they are read.
 */
export * from "./from-legacy-style";
export * from "./from-legacy-template";
export * from "./to-snapshot";
