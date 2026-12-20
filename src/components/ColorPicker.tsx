import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { hexToHsv, hsvToHex, onRing, onWheel, type Hsv } from "../lib/color"
import ColorNumber from "./ColorNumber"

type Props = {
  color: string // the color on the walls
  onPreview: (hex: string | null) => void // while your finger is down
  onColor: (hex: string) => void // when you let go
  onSave: () => void
  alreadySaved: boolean // the color on the walls is already in Saved colors
  onClose: () => void
}

const RING = 24 // width of the light-and-dark ring, in screen pixels

export default function ColorPicker({ color, onPreview, onColor, onSave, alreadySaved, onClose }: Props) {
  const [picked, setPicked] = useState<Hsv>(() => hexToHsv(color))
  // Keep the wheel where you left it, unless the color was changed some other way.
  const hsv = hsvToHex(picked) === color ? picked : hexToHsv(color)
  const drag = useRef<{ part: "wheel" | "ring"; color: Hsv } | null>(null)
  const [dragging, setDragging] = useState<Hsv | null>(null)
  const at = dragging ?? hsv
  const hex = hsvToHex(at)
  const panel = useRef<HTMLDivElement>(null)
  const top = useRef<number | null>(null)

  // The Why box above comes and goes with the color; the picker shouldn't jump when it does.
  useLayoutEffect(() => {
    const now = panel.current!.getBoundingClientRect().top
    if (top.current !== null && Math.abs(now - top.current) > 1) window.scrollBy(0, now - top.current)
    top.current = null
  }, [color])

  // A click or tap outside closes the picker. Scrolling doesn't, and nor do Recently viewed colors.
  useEffect(() => {
    let down: { x: number; y: number } | null = null
    const press = (e: globalThis.PointerEvent) => {
      const kept = (e.target as Element).closest("[data-keeps-picker]")
      down = kept || panel.current!.contains(e.target as Node) ? null : { x: e.clientX, y: e.clientY }
    }
    const release = (e: globalThis.PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) onClose()
      down = null
    }
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("pointerdown", press)
    window.addEventListener("pointerup", release)
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("pointerdown", press)
      window.removeEventListener("pointerup", release)
      window.removeEventListener("keydown", key)
    }
  }, [onClose])

  function offset(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2, radius: box.width / 2 }
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    const { x, y, radius } = offset(e)
    current.color = current.part === "ring" ? onRing(current.color, x, y) : onWheel(current.color, x, y, radius - RING)
    setDragging(current.color)
    onPreview(hsvToHex(current.color))
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const { x, y, radius } = offset(e)
    const far = Math.hypot(x, y)
    if (far > radius) return // the empty corners around the circle
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { part: far > radius - RING ? "ring" : "wheel", color: at }
    move(e)
  }

  function stop(land: boolean) {
    const current = drag.current
    if (!current) return
    drag.current = null
    setDragging(null)
    onPreview(null)
    if (!land) return
    setPicked(current.color)
    top.current = hsvToHex(current.color) === color ? null : panel.current!.getBoundingClientRect().top
    onColor(hsvToHex(current.color))
  }

  // Knob places, as shares of the whole circle.
  const spot = (degrees: number, radius: string) => {
    const a = ((degrees - 90) * Math.PI) / 180
    return { left: `calc(50% + ${Math.cos(a)} * ${radius})`, top: `calc(50% + ${Math.sin(a)} * ${radius})` }
  }
  const shade = (v: number) => hsvToHex({ ...at, v })

  return (
    <div ref={panel} data-picker role="group" aria-label="Color picker" className="relative border-b border-line pb-4">
      <button type="button" aria-label="Close color picker" onClick={onClose} className="absolute top-0 right-0 z-[1] size-11 cursor-pointer text-[22px] leading-none">
        ×
      </button>
      <div
        role="application"
        aria-label="Color wheel. You can also type a number in Color #."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => stop(true)}
        onPointerCancel={() => stop(false)}
        className="relative mx-auto aspect-square w-[min(100%,200px,30vh)] sm:w-[min(100%,240px)] cursor-crosshair touch-none select-none [-webkit-touch-callout:none]"
      >
        {/* The ring: light and dark. */}
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: `conic-gradient(${shade(0)}, ${shade(0.5)}, ${shade(1)}, ${shade(0.5)}, ${shade(0)})` }}
        />
        <div className="absolute rounded-full bg-background" style={{ inset: RING - 8 }} />
        {/* The wheel: color. */}
        <div className="pi-wheel absolute rounded-full" style={{ inset: RING }}>
          <div className="absolute inset-0 rounded-full bg-black" style={{ opacity: 1 - at.v }} />
        </div>
        <span className="pi-knob size-[14px] bg-white" style={spot(at.v * 180, `(50% - ${(RING - 8) / 2}px)`)} />
        <span className="pi-knob size-[24px]" style={{ ...spot(at.h, `(50% - ${RING}px) * ${at.s}`), backgroundColor: hex }} />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span aria-hidden="true" className="size-10 border border-line" style={{ backgroundColor: hex }} />
        <div>
          <p className="pi-label">Color #</p>
          <ColorNumber color={hex} onColor={onColor} />
        </div>
        <button type="button" disabled={alreadySaved} onClick={onSave} className="pi-button pi-primary ml-auto disabled:cursor-default">
          {alreadySaved ? "Saved" : "Save color"}
        </button>
      </div>
    </div>
  )
}
