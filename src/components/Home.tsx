import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import BeforeAfter from "./BeforeAfter"
import FullScreen from "./FullScreen"
import { colorName, RECOMMENDED } from "../data/colors"
import { repaint, shading } from "../lib/paint"
import ColorNumber from "./ColorNumber"
import ColorPicker from "./ColorPicker"
import RecentlyViewed from "./RecentlyViewed"
import SavedColors from "./SavedColors"
import type { Room, View } from "../lib/rooms"
import { cn } from "../lib/utils"
import type { Pixels } from "../lib/wallFinder"
import { unpackMask } from "../lib/walls"
import PhotoCanvas from "./PhotoCanvas"

type Props = {
  room: Room
  recent: string[]
  saved: string[]
  photo: Pixels
  view: View
  couldNotSave: boolean
  onView: (view: View) => void
  onColor: (hex: string) => void
  onSave: () => void
  onRemoveSaved: (hex: string) => void
  onRemoveRecent: (hex: string) => void
  onClearRecent: () => void
  onChangePhoto: () => void
  onEditWalls: () => void
}

const LINKS_STAY = 4000
const GAP_UNDER_PHOTO = 10 // space between the photo and what's lined up under it

export default function Home({
  room,
  recent,
  saved,
  photo,
  view,
  couldNotSave,
  onView,
  onColor,
  onSave,
  onRemoveSaved,
  onRemoveRecent,
  onClearRecent,
  onChangePhoto,
  onEditWalls,
}: Props) {
  const [links, setLinks] = useState(false)
  const [full, setFull] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const closeFull = useCallback(() => setFull(false), [])

  function showLinks() {
    setLinks(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setLinks(false), LINKS_STAY)
  }
  const mask = useMemo(() => unpackMask(room.walls, photo.width * photo.height), [room.walls, photo])
  const shade = useMemo(() => shading(photo, mask), [photo, mask])
  const [picking, setPicking] = useState(false)
  // The color under your finger on the wheel, before you let go.
  const [preview, setPreview] = useState<string | null>(null)
  const closePicker = useCallback(() => {
    setPicking(false)
    setPreview(null)
  }, [])
  // With the picker open, the screen lines up the same way each time: the selected color's name
  // just under the photo, or the Recommended heading when one of those is selected.
  useLayoutEffect(() => {
    if (!picking) return
    const top = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().top
    // The photo sticks to the top of the screen, so its height is where its bottom edge will be.
    const photoBottom = document.querySelector(".pi-stuck")!.getBoundingClientRect().height
    const isRecommended = RECOMMENDED[room.type].some((c) => c.hex === room.color)
    const scroll = top(isRecommended ? "[data-recommended]" : "[data-selected-color]") - photoBottom - GAP_UNDER_PHOTO
    if (Math.abs(scroll) > 1) window.scrollBy(0, scroll)
  }, [picking, room.color, room.type])

  const painted = useMemo(() => repaint(photo, shade, preview ?? room.color), [photo, shade, preview, room.color])
  const colors = RECOMMENDED[room.type]
  const alreadySaved = saved.includes(room.color.toUpperCase())
  const selected = colors.find((c) => c.hex === room.color)
  const shown = view === "after" || preview ? painted : photo.data
  const label = view === "after" ? `Your ${room.type} painted ${colorName(room.color)}` : `Your ${room.type} before painting`

  return (
    <>
      {/* On a phone there's no mouse-over, so tapping the photo shows the frame links. */}
      <div className={cn("pi-frame flex justify-center", picking ? "pi-stuck sticky top-0 z-[5]" : "relative")} onClick={showLinks}>
        <PhotoCanvas photo={photo} shown={shown} label={label} compact={picking} />
        <div className={cn("pi-links", links && "pi-shown", picking && "hidden")}>
          <button type="button" onClick={onEditWalls}>
            Edit walls
          </button>
          <button type="button" onClick={() => setFull(true)}>
            Full screen
          </button>
        </div>
      </div>
      {full && <FullScreen photo={photo} shown={shown} label={label} view={view} onView={onView} onClose={closeFull} />}

      {couldNotSave && (
        <p role="status" className="mt-tight text-center text-muted-foreground">
          This couldn’t be saved on this device.
        </p>
      )}

      <div className={cn("mt-[14px] flex items-center justify-between gap-section", picking && "hidden")}>
        <BeforeAfter view={view} onView={onView} />
        <button type="button" onClick={onChangePhoto} className="pi-button border border-primary px-3 py-[6px] text-[12px] text-primary">
          Room photos
        </button>
      </div>

      <div data-selected-color className="mt-section flex items-center gap-3">
        <span aria-hidden="true" className="size-9 shrink-0" style={{ backgroundColor: room.color }} />
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          <p className="text-[22px] font-bold">{colorName(room.color)}</p>
          <p className="font-mono text-muted-foreground">{room.color}</p>
        </div>
        {/* Next to the color it saves. The picker has its own while it's open. */}
        {!picking && (
          <button
            type="button"
            disabled={alreadySaved}
            onClick={onSave}
            className="pi-button pi-primary shrink-0 !px-3 !py-[7px] text-[12px] disabled:cursor-default"
          >
            {alreadySaved ? "Saved" : "Save color"}
          </button>
        )}
      </div>

      <h2 data-recommended className="pi-label mt-section mb-2">
        Recommended for a {room.type}
      </h2>
      <div data-keeps-picker className="grid grid-cols-8 gap-tight">
        {colors.map((c) => (
          <button
            key={c.hex}
            type="button"
            aria-label={`${c.name} ${c.hex}`}
            aria-pressed={c.hex === room.color}
            title={`${c.name} ${c.hex}`}
            onClick={() => onColor(c.hex)}
            style={{ backgroundColor: c.hex }}
            className={cn("aspect-square cursor-pointer border border-line", c.hex === room.color && "outline-2 outline-offset-2 outline-primary outline-solid")}
          />
        ))}
      </div>

      {selected && (
        <div className="mt-3 bg-surface-tint px-[14px] py-3">
          <h3 className="mb-[2px] font-semibold">Why {selected.name} works here</h3>
          <p>{selected.why}</p>
        </div>
      )}

      <h2 className="pi-label mt-section mb-2">Select your own color</h2>
      {picking ? (
        <ColorPicker color={room.color} onPreview={setPreview} onColor={onColor} onSave={onSave} alreadySaved={alreadySaved} onClose={closePicker} />
      ) : (
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Select your own color" onClick={() => setPicking(true)} className="pi-rainbow h-10 flex-1 cursor-pointer" />
          <ColorNumber color={room.color} onColor={onColor} />
        </div>
      )}

      <SavedColors saved={saved} current={room.color} onColor={onColor} onRemove={onRemoveSaved} />

      <RecentlyViewed recent={recent} current={room.color} photo={photo} mask={mask} onColor={onColor} onRemove={onRemoveRecent} onClear={onClearRecent} />

    </>
  )
}
