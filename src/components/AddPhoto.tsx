import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { ROOM_TYPES, type RoomType } from "../data/colors"
import { MAX_ROOMS } from "../lib/rooms"
import { cn } from "../lib/utils"
import { readUpload } from "../lib/photo"

export const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

type Props = {
  initialType?: RoomType
  onPhoto: (type: RoomType, photo: string) => void
  onKeepCurrent?: () => void
  full?: boolean // you already have the most rooms there can be
  onSeeRooms?: () => void // from the full message, to the rooms you could delete
}

export default function AddPhoto({ initialType, onPhoto, onKeepCurrent, full, onSeeRooms }: Props) {
  const [type, setType] = useState<RoomType | null>(initialType ?? null)
  const [problem, setProblem] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // If you leave this screen while a big photo is still loading, ignore it.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !type) return
    setProblem(false)
    try {
      const photo = await readUpload(file)
      if (here.current) onPhoto(type, photo)
    } catch {
      setProblem(true)
    }
  }

  return (
    <>
      <div className="pi-frame">
        <div className="flex aspect-[4/3] min-h-[320px] w-full flex-col items-center justify-center gap-section border border-line p-section text-center">
          <p className="text-[22px] leading-tight font-bold">Which room are you painting?</p>
          <div className="flex flex-wrap justify-center gap-tight">
            {ROOM_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={type === option}
                onClick={() => setType(option)}
                className={cn("pi-button border border-line px-3 py-2", type === option && "border-primary bg-primary text-white")}
              >
                {capital(option)}
              </button>
            ))}
          </div>
          <button type="button" disabled={!type || full} onClick={() => input.current?.click()} className="pi-button pi-primary">
            Upload or take a photo
          </button>
          {full && (
            <>
              <p role="alert">You have {MAX_ROOMS} rooms. Delete one first.</p>
              {onSeeRooms && (
                <button type="button" onClick={onSeeRooms} className="cursor-pointer underline">
                  See my rooms
                </button>
              )}
            </>
          )}
          <input ref={input} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          {problem && <p role="alert">That photo couldn’t be opened. Try a JPG or PNG.</p>}
        </div>
      </div>
      {onKeepCurrent && (
        <button type="button" onClick={onKeepCurrent} className="mt-section cursor-pointer underline">
          Current photo
        </button>
      )}
    </>
  )
}
