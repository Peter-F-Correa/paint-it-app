import { useCallback, useEffect, useLayoutEffect, useState } from "react"
import AddPhoto, { capital } from "./components/AddPhoto"
import ConfirmDelete from "./components/ConfirmDelete"
import Home from "./components/Home"
import MarkWalls from "./components/MarkWalls"
import RoomList from "./components/RoomList"
import { ROOM_TYPES, type RoomType } from "./data/colors"
import { readPixels } from "./lib/photo"
import {
  addRoom,
  allRooms,
  clearRecent,
  deleteRoom,
  editWalls,
  isFull,
  landOn,
  load,
  openHome,
  removeRecent,
  replacePhoto,
  removeSaved,
  roomsOfType,
  save,
  saveColor,
  switchRoom,
  switchType,
  type HomeState,
} from "./lib/rooms"
import type { Pixels } from "./lib/wallFinder"

function Logo() {
  return (
    <h1 className="pi-logo text-ink select-none" aria-label="Paint It">
      <span aria-hidden="true">
        Pa
        <span className="relative inline-block">
          ı
          {/* brush-tip dot on the first "i" */}
          <svg width="7" height="14" viewBox="0 0 7 14" className="absolute bottom-[72%] left-1/2 -translate-x-1/2">
            <path
              d="M3.5 0 C4.3 3.5 7 6.5 7 9.8 C7 12.1 5.4 14 3.5 14 C1.6 14 0 12.1 0 9.8 C0 6.5 2.7 3.5 3.5 0 Z"
              fill="currentColor"
            />
          </svg>
        </span>
        nt It
      </span>
    </h1>
  )
}

const store = () => window.localStorage

type NewRoom = { type: RoomType; photo: string }

export default function App() {
  const [home, setHome] = useState<HomeState>(() => openHome(load(store)))
  const [adding, setAdding] = useState(() => !home.data.room)
  // The room type picked from the dropdown, when it differs from the current room's.
  const [wanted, setWanted] = useState<RoomType>()
  const [draft, setDraft] = useState<NewRoom | null>(null)
  const [editing, setEditing] = useState(false)
  // A different photo chosen while editing a room's walls; it only replaces the room's photo on Done.
  const [replacing, setReplacing] = useState<string | null>(null)
  // Changes when the photo being marked is swapped, so Mark your walls starts over.
  const [markKey, setMarkKey] = useState(0)
  // The room type whose rooms the room list is showing, while it's open.
  const [listing, setListing] = useState<RoomType | null>(null)
  // The room waiting on "Delete this room?".
  const [confirming, setConfirming] = useState<string | null>(null)
  const [couldNotSave, setCouldNotSave] = useState(false)
  const [loaded, setLoaded] = useState<{ src: string; pixels: Pixels } | null>(null)

  const room = home.data.room
  const src = draft?.photo ?? (editing ? replacing : null) ?? room?.photo
  const pixels = loaded && loaded.src === src ? loaded.pixels : null

  useEffect(() => {
    if (!src) return
    let current = true
    readPixels(src).then(
      (read) => current && setLoaded({ src, pixels: read }),
      // A photo that can't be opened: drop that room and carry on with the next one, or Add a photo.
      () => {
        if (!current) return
        if (draft || !room?.id) {
          setDraft(null)
          setAdding(true)
          return
        }
        const next = deleteRoom(home, room.id)
        keep(next)
        setWanted(room.type)
        setAdding(!next.data.room)
      },
    )
    return () => {
      current = false
    }
  }, [src])

  function keep(next: HomeState) {
    setHome(next)
    setCouldNotSave(!save(store, next.data))
  }

  // Each screen opens at the top, not wherever the last one was scrolled to.
  const screenName = draft ? "mark" : editing ? "edit" : listing ? "list" : adding || !room ? "add" : "home"
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [screenName])

  const full = isFull(home.data)
  const count = allRooms(home.data).length

  /** The dropdown: show that type's rooms, or its list, or ask for a first photo of that type. */
  function pickType(type: RoomType) {
    if (listing) return setListing(type)
    const next = switchType(home, type)
    if (next) {
      keep(next)
      setAdding(false)
      setWanted(undefined)
    } else {
      setWanted(type)
      setAdding(true)
    }
  }

  /** Delete a room. Deleting the one you're on puts you in the next of its type, or on Add a photo. */
  function removeRoom(id: string) {
    const gone = allRooms(home.data).find((r) => r.id === id)
    const wasCurrent = room?.id === id
    const next = deleteRoom(home, id)
    keep(next)
    setConfirming(null)
    if (!wasCurrent) return
    setEditing(false)
    setListing(null)
    if (next.data.room) {
      setAdding(false)
    } else {
      setWanted(gone?.type)
      setAdding(true)
    }
  }

  const keepRoom = useCallback(() => setConfirming(null), [])

  function screen() {
    if (draft) {
      return pixels && (
        <MarkWalls
          key={markKey}
          photo={pixels}
          onUploadDifferent={(photo) => {
            setDraft({ type: draft.type, photo })
            setMarkKey((k) => k + 1)
          }}
          onDone={(walls, patches) => {
            keep(addRoom(home, draft.type, draft.photo, walls, patches))
            setDraft(null)
          }}
          onCancel={() => {
            // Drop the new photo and go back to the room you were on.
            setDraft(null)
            if (!room) {
              setWanted(draft.type)
              setAdding(true)
            }
          }}
        />
      )
    }
    if (editing && room) {
      return pixels && (
        <MarkWalls
          key={markKey}
          photo={pixels}
          saved={replacing ? undefined : room}
          onUploadDifferent={(photo) => {
            setReplacing(photo)
            setMarkKey((k) => k + 1)
          }}
          onDone={(walls, patches) => {
            keep(replacing ? replacePhoto(home, replacing, walls, patches) : editWalls(home, walls, patches))
            setEditing(false)
            setReplacing(null)
          }}
          onCancel={() => {
            setEditing(false)
            setReplacing(null)
          }}
          onDeleteRoom={() => room.id && setConfirming(room.id)}
        />
      )
    }
    if (listing) {
      return (
        <RoomList
          type={listing}
          rooms={roomsOfType(home.data, listing)}
          currentId={room?.id}
          full={full}
          onPick={(id) => {
            keep(switchRoom(home, id))
            setListing(null)
            setAdding(false)
          }}
          onUpload={() => {
            setWanted(listing)
            setListing(null)
            setAdding(true)
          }}
          onDelete={setConfirming}
          onKeepCurrent={room ? () => setListing(null) : undefined}
        />
      )
    }
    if (adding || !room) {
      return (
        <AddPhoto
          key={wanted ?? "first"}
          full={full}
          initialType={wanted}
          onSeeRooms={() => {
            const here = wanted && roomsOfType(home.data, wanted).length ? wanted : (room?.type ?? home.data.otherRooms?.[0]?.type)
            if (here) {
              setListing(here)
              setAdding(false)
            }
          }}
          onPhoto={(type, photo) => {
            setDraft({ type, photo })
            setAdding(false)
            setWanted(undefined)
          }}
          onKeepCurrent={
            room
              ? () => {
                  setAdding(false)
                  setWanted(undefined)
                }
              : undefined
          }
        />
      )
    }
    return pixels && (
      <Home
        key={room.id}
        room={room}
        recent={home.data.recent ?? []}
        saved={home.data.saved ?? []}
        photo={pixels}
        view={home.view}
        couldNotSave={couldNotSave}
        onView={(view) => setHome({ ...home, view })}
        onColor={(hex) => keep(landOn(home, hex))}
        onSave={() => keep(saveColor(home))}
        onRemoveSaved={(hex) => keep(removeSaved(home, hex))}
        onRemoveRecent={(hex) => keep(removeRecent(home, hex))}
        onClearRecent={() => keep(clearRecent(home))}
        onChangePhoto={() => setListing(room.type)}
        onEditWalls={() => setEditing(true)}
      />
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[520px] px-page pt-[3px] pb-page sm:pt-page">
        <header className="flex min-h-[34px] items-center justify-between gap-section">
          <Logo />
          {(draft || (editing && room)) && <p className="font-semibold">{capital(draft?.type ?? room!.type)}</p>}
          {!draft && !editing && count > 0 && (
            <select
              aria-label="Room type"
              value={listing ?? (adding || !room ? (wanted ?? room?.type ?? home.data.otherRooms?.[0]?.type) : room.type)}
              onChange={(e) => pickType(e.target.value as RoomType)}
              className="cursor-pointer border border-line bg-background px-[10px] py-[7px]"
            >
              {ROOM_TYPES.map((option) => (
                <option key={option} value={option}>
                  {capital(option)}
                </option>
              ))}
            </select>
          )}
        </header>
        <main id="screen" tabIndex={-1} className="mt-section outline-none">
          {screen()}
        </main>
      </div>
      {/* Shows only on a phone held sideways; the screen underneath is left as it was. */}
      <div className="pi-upright">
        <p className="text-[22px] font-bold">Turn your phone upright</p>
      </div>
      {confirming && <ConfirmDelete onKeep={keepRoom} onDelete={() => removeRoom(confirming)} />}
    </div>
  )
}
