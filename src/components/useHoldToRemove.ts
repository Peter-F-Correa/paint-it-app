import { useEffect, useRef, useState, type PointerEvent } from "react"

const LONG_PRESS = 500

/**
 * Press and hold on a phone to show an item's ×. On a laptop the × shows on mouse-over instead (that part is CSS).
 * `scope` keeps two lists with the same color in them apart.
 */
export function useHoldToRemove(scope: string) {
  // The item whose × is showing after a long press.
  const [held, setHeld] = useState<string | null>(null)
  const timer = useRef<number>(undefined)
  const justHeld = useRef<string | null>(null)
  const attribute = `data-hold-${scope}`

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Touching anywhere else puts the × away.
  useEffect(() => {
    if (!held) return
    const away = (e: globalThis.PointerEvent) => {
      if (!(e.target as Element).closest(`[${attribute}="${held}"]`)) setHeld(null)
    }
    window.addEventListener("pointerdown", away)
    return () => window.removeEventListener("pointerdown", away)
  }, [held, attribute])

  const cancel = () => window.clearTimeout(timer.current)

  return {
    held,
    /** Put on the item's outer box, so touching it doesn't count as touching somewhere else. */
    box: (id: string) => ({ [attribute]: id }),
    /** Put on the thing you press. */
    press: (id: string) => ({
      onPointerDown: (e: PointerEvent) => {
        justHeld.current = null
        if (e.pointerType === "mouse") return
        cancel()
        timer.current = window.setTimeout(() => {
          justHeld.current = id
          setHeld(id)
        }, LONG_PRESS)
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    }),
    /** True for the click that comes when you let go after a long press: that only showed the ×, it isn't a tap. */
    wasLongPress: (id: string) => {
      if (justHeld.current !== id) return false
      justHeld.current = null
      return true
    },
    hide: () => setHeld(null),
  }
}
