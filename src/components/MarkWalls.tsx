import { useMemo, useRef, useState, type ChangeEvent } from "react"
import { tint } from "../lib/paint"
import { readUpload } from "../lib/photo"
import { cn } from "../lib/utils"
import { findPatch, prepare, type Pixels } from "../lib/wallFinder"
import {
  brushPatches,
  combine,
  hasWall,
  packMask,
  packPatch,
  redo,
  startHistory,
  step,
  stroke,
  tapWall,
  undo,
  type Brush,
  type Point,
  unpackPatch,
} from "../lib/walls"
import PhotoCanvas, { type Drag } from "./PhotoCanvas"

type Props = {
  photo: Pixels
  saved?: { walls: string; patches?: string[] } // the room's walls, when editing them
  onDone: (walls: string, patches: string[]) => void
  onCancel: () => void
  onDeleteRoom?: () => void // only for a room that exists, not a new photo
  onUploadDifferent: (photo: string) => void // a different photo to mark instead
}

const HINTS = {
  tap: "Tap a wall to mark it. Tap it again to unmark.",
  add: "Drag over the photo to add to your walls.",
  erase: "Drag over the photo to erase.",
}
const TOOLS = [
  ["tap", "Tap"],
  ["add", "Add"],
  ["erase", "Erase"],
] as const

export default function MarkWalls({ photo, saved, onDone, onCancel, onDeleteRoom, onUploadDifferent }: Props) {
  const [history, setHistory] = useState(() => {
    const patches = saved ? (saved.patches ?? [saved.walls]) : []
    return startHistory(patches.map((patch) => unpackPatch(patch, photo.width * photo.height)))
  })
  const [tool, setTool] = useState<"tap" | Brush>("tap")
  const [brushSize, setBrushSize] = useState(32)
  // The walls as they look partway through a brush stroke.
  const [live, setLive] = useState<{ mask: Uint8Array } | null>(null)
  const line = useRef<{ painted: Uint8Array; mask: Uint8Array; last: Point; radius: number; brush: Brush } | null>(null)

  const prepared = useMemo(() => prepare(photo), [photo])
  const marked = useMemo(() => combine(history.now, photo.width * photo.height), [history.now, photo])
  const mask = live?.mask ?? marked
  const shown = useMemo(() => tint(photo, mask), [photo, mask, live])

  function tap(x: number, y: number) {
    const index = Math.min(photo.height - 1, Math.floor(y)) * photo.width + Math.min(photo.width - 1, Math.floor(x))
    setHistory((h) => step(h, tapWall(h.now, index, () => findPatch(prepared, x, y), photo.width)))
  }

  function brushTo(to: Point) {
    const current = line.current
    if (!current) return
    stroke(current.painted, photo.width, current.last, to, current.radius, 1)
    stroke(current.mask, photo.width, current.last, to, current.radius, current.brush === "add" ? 1 : 0)
    current.last = to
    setLive({ mask: current.mask })
  }

  const drag: Drag = {
    start(at, scale) {
      line.current = {
        painted: new Uint8Array(marked.length),
        mask: marked.slice(),
        last: at,
        radius: (brushSize / 2) * scale,
        brush: tool as Brush,
      }
      brushTo(at)
    },
    move: brushTo,
    end() {
      const done = line.current
      line.current = null
      setLive(null)
      if (done) setHistory((h) => step(h, brushPatches(h.now, done.painted, done.brush)))
    },
    abort() {
      line.current = null
      setLive(null)
    },
  }

  const picker = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState(false)

  async function chosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setProblem(false)
    try {
      onUploadDifferent(await readUpload(file))
    } catch {
      setProblem(true)
    }
  }

  const quiet = "pi-button border border-line px-3 py-2 text-[12px] disabled:text-muted-foreground disabled:opacity-60"

  return (
    <>
      <div className="mb-tight flex items-center justify-between gap-3">
        <h2 className="text-[22px] font-bold">Mark your walls</h2>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="pi-button border border-line px-3">
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasWall(mask)}
            onClick={() => onDone(packMask(marked), history.now.map(packPatch))}
            className="pi-button pi-primary"
          >
            Done
          </button>
        </div>
      </div>
      <p className="mb-3">{HINTS[tool]}</p>
      <div className="flex items-center justify-between gap-2">
        <div className="flex border border-primary" role="group" aria-label="Marking tool">
          {TOOLS.map(([value, name]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tool === value}
              onClick={() => setTool(value)}
              className={cn("pi-button px-4 py-[6px] text-[12px] text-primary", tool === value && "bg-primary text-white")}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={!history.past.length} onClick={() => setHistory(undo)} className={quiet}>
            Undo
          </button>
          <button type="button" disabled={!history.future.length} onClick={() => setHistory(redo)} className={quiet}>
            Redo
          </button>
        </div>
      </div>
      {/* The size slider only shows with Add and Erase; with Tap the row is just Use a different photo and Clear all. */}
      <div className="my-1 flex flex-wrap items-center justify-between gap-x-2">
        <label className={cn("flex h-12 items-center gap-3 text-muted-foreground", tool === "tap" && "hidden")}>
          Size
          <input
            type="range"
            aria-label="Brush size"
            min={10}
            max={48}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="pi-slider w-36"
          />
          <span aria-hidden="true" className="flex w-12 justify-center">
            <span
              className="block rounded-full border border-primary"
              style={{ width: brushSize, height: brushSize }}
            />
          </span>
        </label>
        {/* On a row of its own: Use a different photo at the far left, Clear all at the far right, both as plain underlined links. */}
        <div className="flex basis-full items-center justify-between gap-3">
          <button type="button" onClick={() => picker.current?.click()} className="pi-button shrink-0 py-2 text-[12px] font-normal underline">
            Use a different photo
          </button>
          <input ref={picker} type="file" accept="image/*" onChange={chosen} className="hidden" />
          <button
            type="button"
            disabled={!hasWall(marked)}
            onClick={() => setHistory((h) => step(h, []))}
            className="pi-button shrink-0 py-2 text-[12px] font-normal underline disabled:text-muted-foreground disabled:no-underline disabled:opacity-60"
          >
            Clear all
          </button>
        </div>
      </div>
      {problem && <p role="alert">That photo couldn’t be opened. Try a JPG or PNG.</p>}
      <div className="pi-frame flex justify-center">
        <PhotoCanvas
          photo={photo}
          shown={shown}
          label={tool === "tap" ? "Your room, tap a wall to mark it" : "Your room, drag to brush your walls"}
          onTap={tool === "tap" ? tap : undefined}
          drag={tool === "tap" ? undefined : drag}
        />
      </div>
      {onDeleteRoom && (
        <button type="button" onClick={onDeleteRoom} className="mt-2 inline-block cursor-pointer py-3 underline">
          Delete room
        </button>
      )}
    </>
  )
}
