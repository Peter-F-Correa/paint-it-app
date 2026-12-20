import { useEffect, useState } from "react"
import { colorName, type RoomType } from "../data/colors"
import { MAX_ROOMS, type Room } from "../lib/rooms"
import { roomThumbnail } from "../lib/roomThumbnail"
import { cn } from "../lib/utils"

type Props = {
  type: RoomType // the rooms being listed
  rooms: Room[] // of that type, the one you're on first
  currentId?: string
  full: boolean // you already have the most rooms there can be
  onPick: (id: string) => void
  onUpload: () => void
  onDelete: (id: string) => void
  onKeepCurrent?: () => void
}

function Thumbnail({ room }: { room: Room }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let current = true
    roomThumbnail(room).then(
      (picture) => current && setSrc(picture),
      () => {},
    )
    return () => {
      current = false
    }
  }, [room])
  return (
    <span className="block aspect-[4/3] w-[104px] shrink-0 border border-line bg-surface-tint">
      {src && <img alt="" src={src} className="pointer-events-none size-full object-contain select-none" />}
    </span>
  )
}

/** What Room photos opens: this type's rooms, each in its last color, and Upload photo. */
export default function RoomList({ type, rooms, currentId, full, onPick, onUpload, onDelete, onKeepCurrent }: Props) {
  const [warn, setWarn] = useState(false)

  return (
    <>
      <h2 className="text-[22px] font-bold">Room photos</h2>
      <p className="mt-tight mb-section">Pick a {type} photo, or upload a new one.</p>

      {/* Current photo (outlined) on the left, Upload photo (solid) on the right, the same width. */}
      <div className={cn("grid gap-2", onKeepCurrent ? "grid-cols-2" : "grid-cols-1")}>
        {onKeepCurrent && (
          <button
            type="button"
            onClick={onKeepCurrent}
            className="pi-button border border-primary px-2 py-[9px] text-[12px] text-primary"
          >
            Current photo
          </button>
        )}
        <button
          type="button"
          onClick={() => (full ? setWarn(true) : onUpload())}
          className="pi-button pi-primary !px-2 !py-[9px] text-[12px]"
        >
          Upload photo
        </button>
      </div>
      {warn && (
        <p role="alert" className="mt-tight">
          You have {MAX_ROOMS} rooms. Delete one first.
        </p>
      )}

      {rooms.length === 0 ? (
        <p className="mt-section text-muted-foreground">No {type} photos yet.</p>
      ) : (
        <ul className="mt-section flex flex-col gap-tight">
          {rooms.map((room) => (
            <li key={room.id} className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={room.id === currentId}
                aria-label={`${room.type} photo, ${colorName(room.color)} ${room.color}`}
                onClick={() => room.id && onPick(room.id)}
                className={cn(
                  "flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-1 text-left",
                  room.id === currentId && "outline-2 outline-offset-0 outline-primary outline-solid",
                )}
              >
                <Thumbnail room={room} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{colorName(room.color)}</span>
                  <span className="block font-mono text-muted-foreground">{room.color}</span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Delete this ${room.type} photo, ${colorName(room.color)} ${room.color}`}
                onClick={() => room.id && onDelete(room.id)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-[22px] leading-none"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

    </>
  )
}
