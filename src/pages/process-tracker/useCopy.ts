import { useEffect, useRef, useState } from 'react'

/**
 * How long the copied tick stays before the glyph turns back over. Long enough to read, short
 * enough that a second copy is not waiting on it.
 */
const COPIED_MS = 1600

/**
 * Copy a value, and say so for a moment — the workflow id in the pane's summary and the whole
 * payload in the JSON panel's header both do this, and a copy control with no answer leaves
 * you pressing it twice.
 *
 * The timer is cleared on unmount as well as on the next press: switching workflows while the
 * tick is up unmounts the button, and a setState after that is a warning in the console and a
 * leak in principle.
 *
 * Used by every copy control in the module — the workflow id, each job id, and the payload —
 * so the tick means the same thing and lasts the same time wherever you press it.
 */
export function useCopy(value: string) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = () => {
    navigator.clipboard.writeText(value).then(
      () => {
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), COPIED_MS)
      },
      () => {
        // Permission denied, or a context the clipboard is not available in. Two things
        // follow, and `void` on the promise got both wrong: the tick must not appear,
        // because the only report this control makes should not be a false one; and the
        // rejection must be handled, or it surfaces as an uncaught error in the console of
        // a page that is otherwise clean.
      },
    )
  }

  return { copied, copy }
}
