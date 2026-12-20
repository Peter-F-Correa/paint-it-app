import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { colorName } from "../data/colors"
import { repaint, shading, shrink } from "../lib/paint"
import { cn } from "../lib/utils"
import type { Pixels } from "../lib/wallFinder"
import { useHoldToRemove } from "./useHoldToRemove"

type Props = {
  recent: string[]
  current: string // the color on the walls
  photo: Pixels
  mask: Uint8Array
  onColor: (hex: string) => void
  onRemove: (hex: string) => void
  onClear: () => void
}

/** The room you're on, repainted in each color you've landed on, newest on the left. */
export default function RecentlyViewed({ recent, current, photo, mask, onColor, onRemove, onClear }: Props) {
  const strip = useRef<HTMLDivElement>(null)
  const hold = useHoldToRemove("recent")

  // One small copy of the room does for every thumbnail, and each color is painted once.
  const paintThumbnail = useMemo(() => {
    const small = shrink(photo, mask, 264)
    const shade = shading(small.photo, small.mask)
    const canvas = document.createElement("canvas")
    canvas.width = small.photo.width
    canvas.height = small.photo.height
    const context = canvas.getContext("2d")!
    const done = new Map<string, string>()
    return (hex: string) => {
      let picture = done.get(hex)
      if (!picture) {
        const pixels = repaint(small.photo, shade, hex)
        context.putImageData(new ImageData(new Uint8ClampedArray(pixels), canvas.width, canvas.height), 0, 0)
        picture = canvas.toDataURL("image/jpeg", 0.85)
        done.set(hex, picture)
      }
      return picture
    }
  }, [photo, mask])

  // The Why box above comes and goes with the color. Keep these where your finger is.
  const section = useRef<HTMLElement>(null)
  const top = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (top.current === null) return
    const moved = section.current!.getBoundingClientRect().top - top.current
    top.current = null
    if (Math.abs(moved) > 1) window.scrollBy(0, moved)
  }, [recent])

  function tap(hex: string) {
    top.current = section.current!.getBoundingClientRect().top
    onColor(hex)
  }

  // Show the newest one.
  useEffect(() => {
    if (strip.current) strip.current.scrollLeft = 0
  }, [recent[0]])

  return (
    <section ref={section} aria-label="Recently viewed" data-keeps-picker>
      <div className="mt-section mb-2 flex items-end justify-between gap-3">
        <h2 className="pi-label">Recently viewed</h2>
        {recent.length > 0 && (
          <button type="button" onClick={onClear} className="cursor-pointer py-1 text-[12px] underline">
            Clear all
          </button>
        )}
      </div>
      {recent.length === 0 ? (
        <p className="text-muted-foreground">Colors you try show up here.</p>
      ) : (
        <div ref={strip} className="-mx-[6px] flex gap-tight overflow-x-auto px-[6px] pt-[6px] pb-1">
          {recent.map((hex) => (
            <div key={hex} {...hold.box(hex)} className="pi-holdable relative w-[144px] shrink-0">
              <button
                type="button"
                aria-label={`Recently viewed: ${colorName(hex)} ${hex}`}
                aria-pressed={hex === current}
                onClick={() => !hold.wasLongPress(hex) && tap(hex)}
                {...hold.press(hex)}
                className="block w-full cursor-pointer text-left select-none [-webkit-touch-callout:none]"
              >
                <img
                  alt=""
                  src={paintThumbnail(hex)}
                  draggable={false}
                  // Pressing the picture should press the button, not make an iPhone show an enlarged preview.
                  className={cn(
                    "pointer-events-none aspect-[4/3] w-full border border-line object-contain select-none [-webkit-touch-callout:none] [-webkit-user-drag:none]",
                    hex === current && "outline-2 outline-offset-2 outline-primary outline-solid",
                  )}
                />
                <span className="mt-2 block truncate text-[11px] text-muted-foreground">
                  {colorName(hex)} <span className="font-mono">{hex}</span>
                </span>
              </button>
              {/* At the top right of the thumbnail, inside it so the scrolling row doesn't clip it. */}
              <button
                type="button"
                aria-label={`Remove recently viewed color ${hex}`}
                onClick={() => {
                  hold.hide()
                  onRemove(hex)
                }}
                className={cn(
                  "pi-remove absolute top-1 right-1 flex size-6 cursor-pointer items-center justify-center border border-line bg-background text-[14px] leading-none before:absolute before:top-0 before:right-0 before:bottom-[-8px] before:left-[-8px] before:content-['']",
                  hold.held === hex && "pi-shown",
                )}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
