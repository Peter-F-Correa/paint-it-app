import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

type Props = { onKeep: () => void; onDelete: () => void }

/** "Delete this room?" with Keep it first, so the safe answer is the one already in reach. */
export default function ConfirmDelete({ onKeep, onDelete }: Props) {
  const keepButton = useRef<HTMLButtonElement>(null)

  // The screen behind can't be reached until you answer.
  useEffect(() => {
    const app = document.getElementById("root")!
    const before = document.activeElement as HTMLElement | null
    app.inert = true
    keepButton.current!.focus()
    const key = (e: KeyboardEvent) => e.key === "Escape" && onKeep()
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
      app.inert = false
      // The thing you pressed may be gone by now (a room you just deleted), so fall back to the screen itself.
      const back = before?.isConnected ? before : document.getElementById("screen")
      back?.focus({ preventScroll: true })
    }
  }, [onKeep])

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/35 p-page" onClick={(e) => e.target === e.currentTarget && onKeep()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="delete-room-title" aria-describedby="delete-room-detail" className="w-full max-w-[360px] border border-line bg-background p-[18px]">
        <h2 id="delete-room-title" className="font-bold">
          Delete this room?
        </h2>
        <p id="delete-room-detail" className="mt-tight">
          The photo and its marked walls will be gone. Your saved and recently viewed colors stay.
        </p>
        <div className="mt-section flex justify-end gap-2">
          <button ref={keepButton} type="button" onClick={onKeep} className="pi-button border border-line px-4 py-2">
            Keep it
          </button>
          <button type="button" onClick={onDelete} className="pi-button border border-ink px-4 py-2">
            Delete
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
