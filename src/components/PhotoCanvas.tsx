import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react"
import { cn } from "../lib/utils"
import type { Pixels } from "../lib/wallFinder"
import type { Point } from "../lib/walls"

/** Dragging a finger or mouse across the photo. `scale` is photo pixels per screen pixel. */
export type Drag = {
  start: (at: Point, scale: number) => void
  move: (to: Point) => void
  end: () => void
  abort: () => void
}

type Props = {
  photo: Pixels
  shown: Uint8ClampedArray // what to display: original, tinted or painted
  label: string
  onTap?: (x: number, y: number) => void
  drag?: Drag
  size?: { width: number; height: number } // exact size on screen, for Full screen
  compact?: boolean // smaller, while the color picker is open
}

export default function PhotoCanvas({ photo, shown, label, onTap, drag, size, compact }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const finger = useRef<number | null>(null)

  useEffect(() => {
    const image = new ImageData(new Uint8ClampedArray(shown), photo.width, photo.height)
    ref.current!.getContext("2d")!.putImageData(image, 0, 0)
  }, [photo, shown])

  function spot(e: MouseEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - box.left) / box.width) * photo.width,
      y: ((e.clientY - box.top) / box.height) * photo.height,
      scale: photo.width / box.width,
    }
  }

  function down(e: PointerEvent<HTMLCanvasElement>) {
    // A second finger means you're zooming, not brushing.
    if (finger.current !== null) return stop(true)
    if (!e.isPrimary || e.button !== 0) return
    finger.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y, scale } = spot(e)
    drag!.start({ x, y }, scale)
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== finger.current) return
    const { x, y } = spot(e)
    drag!.move({ x, y })
  }

  function stop(aborted: boolean) {
    if (finger.current === null) return
    finger.current = null
    if (aborted) drag!.abort()
    else drag!.end()
  }

  return (
    <canvas
      ref={ref}
      width={photo.width}
      height={photo.height}
      role="img"
      aria-label={label}
      onClick={onTap && ((e) => onTap(spot(e).x, spot(e).y))}
      onPointerDown={drag && down}
      onPointerMove={drag && move}
      onPointerUp={drag && ((e) => e.pointerId === finger.current && stop(false))}
      onPointerCancel={drag && (() => stop(true))}
      style={size}
      className={`block select-none [-webkit-touch-callout:none] ${size ? "" : cn("h-auto w-auto max-w-full", compact ? "max-h-[32vh]" : "max-h-[70vh]")} ${
        drag ? "cursor-crosshair touch-pinch-zoom" : onTap ? "cursor-crosshair touch-manipulation" : ""
      }`}
    />
  )
}
