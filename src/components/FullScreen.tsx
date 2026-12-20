import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { fullScreenLayout } from "../lib/fullScreen"
import type { View } from "../lib/rooms"
import { cn } from "../lib/utils"
import type { Pixels } from "../lib/wallFinder"
import BeforeAfter from "./BeforeAfter"
import PhotoCanvas from "./PhotoCanvas"

type Props = {
  photo: Pixels
  shown: Uint8ClampedArray
  label: string
  view: View
  onView: (view: View) => void
  onClose: () => void
}

const FADE_AFTER = 3000
const screenSize = () => ({ width: window.innerWidth, height: window.innerHeight })

export default function FullScreen({ photo, shown, label, view, onView, onClose }: Props) {
  const [screen, setScreen] = useState(screenSize)
  const [awake, setAwake] = useState(true)
  const timer = useRef<number>(undefined)
  const layout = fullScreenLayout(screen.width, screen.height, photo.width, photo.height)
  const hidden = layout.controls === "over" && !awake
  const wakingTap = useRef(false)
  const dialog = useRef<HTMLDivElement>(null)

  // The screen behind can't be reached until you close this.
  useEffect(() => {
    const app = document.getElementById("root")!
    const before = document.activeElement as HTMLElement | null
    app.inert = true
    dialog.current!.focus()
    return () => {
      app.inert = false
      before?.focus({ preventScroll: true })
    }
  }, [])

  const wake = useCallback(() => {
    setAwake(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAwake(false), FADE_AFTER)
  }, [])

  useEffect(() => {
    wake()
    return () => window.clearTimeout(timer.current)
  }, [wake])

  useEffect(() => {
    const resize = () => {
      setScreen(screenSize())
      wake()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      else wake()
    }
    window.addEventListener("resize", resize)
    window.addEventListener("keydown", key)
    const scroll = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("resize", resize)
      window.removeEventListener("keydown", key)
      document.body.style.overflow = scroll
    }
  }, [onClose, wake])

  const fade = cn("absolute transition-opacity duration-300", hidden && "pointer-events-none opacity-0")
  const close = (
    <button
      type="button"
      aria-label="Close full screen"
      onClick={onClose}
      className="pi-button flex size-11 items-center justify-center border border-line bg-background text-[22px] leading-none font-normal"
    >
      ×
    </button>
  )
  const beside = (screen.width - layout.width) / 2
  const above = (screen.height - layout.height) / 2

  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Full screen"
      onPointerDown={() => {
        wakingTap.current = hidden
        wake()
      }}
      onClickCapture={(e) => {
        if (wakingTap.current) e.stopPropagation()
        wakingTap.current = false
      }}
      onPointerMove={wake}
      className="fixed inset-0 z-10 flex items-center justify-center bg-background outline-none"
    >
      <PhotoCanvas photo={photo} shown={shown} label={label} size={layout} />
      {layout.controls === "sides" ? (
        <div className="absolute inset-y-0 right-0 flex flex-col items-center py-2" style={{ width: beside }}>
          {close}
          <div className="flex flex-1 items-center">
            <BeforeAfter view={view} onView={onView} stacked />
          </div>
          <div className="size-11" />
        </div>
      ) : (
        <>
          <div className={cn(fade, "right-2")} style={{ top: layout.controls === "bars" ? (above - 44) / 2 : 8 }}>
            {close}
          </div>
          <div
            className={cn(fade, "left-1/2 -translate-x-1/2")}
            style={{ bottom: layout.controls === "bars" ? (above - 34) / 2 : 14 }}
          >
            <BeforeAfter view={view} onView={onView} />
          </div>
        </>
      )}
    </div>,
    document.body,
  )
}
