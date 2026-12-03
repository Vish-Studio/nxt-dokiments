/**
 * Renders every document through the templating engine instead of the old
 * `StandardDocument` and `CvDocument` components. Off unless
 * `NEXT_PUBLIC_TEMPLATE_ENGINE_RENDERER` is exactly `"true"`.
 *
 * The two renderers produce identical markup (proven by
 * `document-renderer.parity.test.ts`), so switching is invisible. Once
 * documents made by the engine exist in an environment, the flag must stay
 * on there: only the engine can render them.
 *
 * Inlined into the client bundle at build time, so flipping it needs a
 * rebuild and redeploy, not just an env change.
 */
export const templateEngineRendererEnabled =
  process.env.NEXT_PUBLIC_TEMPLATE_ENGINE_RENDERER === "true";
