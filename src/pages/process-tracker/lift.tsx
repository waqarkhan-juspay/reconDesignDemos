import { FOUNDATION_THEME } from '@juspay/blend-design-system'
import type { CSSProperties, ReactNode } from 'react'

/**
 * The shadow under a Blend button that has a surface.
 *
 * blend-gap: Blend publishes the token and then does not read it. `getButtonTokens` has a
 * whole `shadow[type][subType][state]` tree (buttonV2.light.tokens.ts:524) and 0.0.37's
 * `ButtonV2` never looks at it — grep the component for "shadow" and there is nothing.
 * `TextInputV2` is the same: `boxShadow: shadows.sm` at line 168 of its tokens, unread. So
 * the token route is closed for both, and these frames put a shadow on every control with a
 * fill or a border: Retry, Copy, Pause, Resume, both overflow menus, Filter and the rail's
 * search field (nodes 2457:33163, 2487:48589, 2457:33607, 2487:45737, 2487:44663,
 * 2487:44662). Sampling the design's own render under a Retry shows four rows fading
 * 237 → 255, so it is a visible lift and not a rounding artefact.
 *
 * One rule in src/index.css and one wrapper per call site, so it can never reach a control
 * nobody wrapped — in particular the disclosure and the copy glyph, which are `inline` and
 * flat in Blend and in the design alike. `> button` for a Blend button, which is its own
 * root; `input` at any depth for the search field, whose border and radius are on the input
 * itself under two wrapper divs.
 *
 * Delete this the day ButtonV2 and TextInputV2 read the shadow tokens they already ship.
 */
export function Lift({
  shadow,
  children,
}: {
  // Blend types its shadow scale as `BoxShadow | undefined`, so the value widens even though
  // every entry in the shipped scale is a string.
  shadow: string | undefined
  children: ReactNode
}) {
  return (
    <span className="pt-lift contents" style={{ '--pt-lift': shadow } as CSSProperties}>
      {children}
    </span>
  )
}

/** What a button with a fill or a border carries. */
export const LIFT = FOUNDATION_THEME.shadows.sm
/**
 * And what the rail's Filter button carries — one step lighter, which is the one place the
 * frames distinguish the two (node 2487:44663 against 2487:48589).
 */
export const LIFT_XS = FOUNDATION_THEME.shadows.xs
