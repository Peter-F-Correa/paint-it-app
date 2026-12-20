// Slice 5: keep several rooms.
import { describe, expect, it } from "vitest"
import { RECOMMENDED } from "../data/colors"
import {
  addRoom,
  allRooms,
  deleteRoom,
  editWalls,
  finishRoom,
  isFull,
  landOn,
  load,
  MAX_ROOMS,
  openHome,
  roomsOfType,
  save,
  STORAGE_KEY,
  switchRoom,
  switchType,
  type HomeState,
  type Room,
} from "./rooms"

function fakeStore() {
  const items = new Map<string, string>()
  return () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  })
}

const first = (type: Room["type"] = "kitchen", photo = "data:first") => finishRoom(type, photo, "0,4")
/** Done on a new photo, as many times as asked. */
const adding = (state: HomeState, ...rooms: [Room["type"], string][]) => rooms.reduce((s, [type, photo]) => addRoom(s, type, photo, "0,4"), state)
const ids = (state: HomeState) => allRooms(state.data).map((r) => r.id)
const photos = (rooms: Room[]) => rooms.map((r) => r.photo)

describe("adding a room", () => {
  it("makes the new photo the room you're on, and keeps the one you were on", () => {
    const state = adding(first(), ["kitchen", "data:second"])
    expect(state.data.room?.photo).toBe("data:second")
    expect(photos(allRooms(state.data))).toEqual(["data:second", "data:first"])
  })

  it("counts two photos of the same kitchen as two rooms", () => {
    const state = adding(first("kitchen", "data:same"), ["kitchen", "data:same"])
    expect(allRooms(state.data)).toHaveLength(2)
    expect(new Set(ids(state)).size).toBe(2)
  })

  it("starts a new room on the first recommended color for its type, on After", () => {
    const state = adding(landOn(first(), "#123456"), ["bedroom", "data:bed"])
    expect(state.data.room?.color).toBe(RECOMMENDED.bedroom[0].hex)
    expect(state.view).toBe("after")
  })

  it("stops at 10 rooms in total", () => {
    let state = first()
    for (let n = 1; n < MAX_ROOMS; n++) state = adding(state, ["kitchen", `data:${n}`])
    expect(allRooms(state.data)).toHaveLength(MAX_ROOMS)
    expect(isFull(state.data)).toBe(true)
    expect(adding(state, ["bedroom", "data:eleventh"])).toBe(state)
  })

  it("counts all room types toward the 10", () => {
    let state = first("kitchen")
    for (let n = 1; n < MAX_ROOMS; n++) state = adding(state, [n % 2 ? "bedroom" : "hallway", `data:${n}`])
    expect(isFull(state.data)).toBe(true)
  })
})

describe("each room remembers its color", () => {
  it("through switching away and back", () => {
    const a = landOn(first("kitchen", "data:a"), "#111111")
    const b = landOn(adding(a, ["kitchen", "data:b"]), "#222222")
    const backToA = switchRoom(b, a.data.room!.id!)
    expect(backToA.data.room?.color).toBe("#111111")
    expect(switchRoom(backToA, b.data.room!.id!).data.room?.color).toBe("#222222")
  })

  it("and each room is opened on After", () => {
    const state = adding(first(), ["kitchen", "data:b"])
    expect(switchRoom({ ...state, view: "before" }, state.data.otherRooms![0].id!).view).toBe("after")
  })
})

describe("the room list and the dropdown", () => {
  const state = () => adding(first("kitchen", "data:k1"), ["bedroom", "data:b1"], ["kitchen", "data:k2"], ["bedroom", "data:b2"])

  it("list only the rooms of one type, the one you're on first", () => {
    expect(photos(roomsOfType(state().data, "kitchen"))).toEqual(["data:k2", "data:k1"])
    expect(photos(roomsOfType(state().data, "bedroom"))).toEqual(["data:b2", "data:b1"])
    expect(roomsOfType(state().data, "hallway")).toEqual([])
  })

  it("open the room of that type you used most recently", () => {
    // The kitchens were last used in this order: k2, then k1.
    const s = state()
    expect(switchType(s, "kitchen")?.data.room?.photo).toBe("data:k2")
    const k1 = switchRoom(s, roomsOfType(s.data, "kitchen")[1].id!)
    expect(switchType(adding(k1, ["bedroom", "data:b3"]), "kitchen")?.data.room?.photo).toBe("data:k1")
  })

  it("stay put when you pick the type you're already in", () => {
    const s = state()
    expect(switchType(s, "bedroom")).toBe(s)
  })

  it("say so when there's no room of that type", () => {
    expect(switchType(state(), "hallway")).toBeNull()
  })

  it("keep the order of the others, most recently used first", () => {
    const s = state()
    const next = switchRoom(s, s.data.otherRooms![2].id!)
    expect(next.data.otherRooms![0].id).toBe(s.data.room!.id)
    expect(allRooms(next.data)).toHaveLength(4)
  })
})

describe("deleting a room", () => {
  const state = () => adding(first("kitchen", "data:k1"), ["bedroom", "data:b1"], ["kitchen", "data:k2"], ["kitchen", "data:k3"])

  it("takes out just that room", () => {
    const s = state()
    const gone = s.data.otherRooms![0]
    const after = deleteRoom(s, gone.id!)
    expect(allRooms(after.data)).toHaveLength(3)
    expect(ids(after)).not.toContain(gone.id)
    expect(after.data.room).toBe(s.data.room)
  })

  it("puts the most recent other room of that type in its place when it's the one you're on", () => {
    const s = state()
    const after = deleteRoom(s, s.data.room!.id!)
    expect(after.data.room?.photo).toBe("data:k2")
    expect(allRooms(after.data)).toHaveLength(3)
    expect(after.view).toBe("after")
  })

  it("leaves you with no room (Add a photo) when there's no other of that type, keeping the rest", () => {
    const s = adding(first("bedroom", "data:b"), ["kitchen", "data:k"])
    const after = deleteRoom(s, s.data.room!.id!)
    expect(after.data.room).toBeNull()
    expect(photos(allRooms(after.data))).toEqual(["data:b"])
  })

  it("leaves Recently viewed and Saved colors alone", () => {
    const base = adding(first(), ["kitchen", "data:k2"])
    const withColors: HomeState = { ...base, data: { ...base.data, recent: ["#111111", "#222222"], saved: ["#333333"] } }
    for (const id of ids(withColors)) {
      const after = deleteRoom(withColors, id!)
      expect(after.data.recent).toEqual(["#111111", "#222222"])
      expect(after.data.saved).toEqual(["#333333"])
    }
  })

  it("does nothing for a room that isn't there", () => {
    const s = state()
    expect(allRooms(deleteRoom(s, "nope").data)).toHaveLength(4)
  })

  it("makes room for a new one again", () => {
    let s = first()
    for (let n = 1; n < MAX_ROOMS; n++) s = adding(s, ["kitchen", `data:${n}`])
    expect(isFull(deleteRoom(s, s.data.otherRooms![0].id!).data)).toBe(false)
  })
})

describe("rooms never touch Recently viewed", () => {
  it("not when adding, switching or editing walls", () => {
    const recent = ["#111111", "#222222"]
    const base = first()
    const s: HomeState = { ...base, data: { ...base.data, recent } }
    const added = adding(s, ["bedroom", "data:b"])
    expect(added.data.recent).toEqual(recent)
    expect(switchRoom(added, added.data.otherRooms![0].id!).data.recent).toEqual(recent)
    expect(editWalls(added, "1,3").data.recent).toEqual(recent)
  })

  it("and editing walls keeps the other rooms", () => {
    const s = adding(first(), ["bedroom", "data:b"])
    expect(allRooms(editWalls(s, "1,3").data)).toHaveLength(2)
  })
})

describe("coming back", () => {
  it("opens the last room you were on, with all your rooms", () => {
    const store = fakeStore()
    const a = adding(landOn(first("kitchen", "data:k"), "#111111"), ["bedroom", "data:b"])
    const kitchen = a.data.otherRooms![0]
    const onKitchen = switchRoom(a, kitchen.id!)
    save(store, onKitchen.data)
    const back = openHome(load(store))
    expect(back.data.room?.photo).toBe("data:k")
    expect(back.data.room?.color).toBe("#111111")
    expect(photos(allRooms(back.data))).toEqual(["data:k", "data:b"])
    expect(back.view).toBe("after")
  })

  it("gives rooms saved before there were several an id of their own", () => {
    const store = fakeStore()
    const old = { type: "kitchen", photo: "data:old", walls: "0,4", color: "#ABCDEF" }
    store().setItem(STORAGE_KEY, JSON.stringify({ room: old, recent: ["#111111"] }))
    const back = load(store)
    expect(back.room).toMatchObject(old)
    expect(back.room?.id).toBeTruthy()
    expect(back.recent).toEqual(["#111111"])
    expect(back.otherRooms).toBeUndefined()
  })

  it("opens the newest other room if you left between rooms", () => {
    const store = fakeStore()
    const a = adding(first("bedroom", "data:b"), ["kitchen", "data:k"])
    save(store, deleteRoom(a, a.data.room!.id!).data)
    const back = load(store)
    expect(back.room?.photo).toBe("data:b")
  })

  it("drops anything unreadable, and anything past 10 rooms", () => {
    const store = fakeStore()
    const room = (n: number) => ({ id: `r${n}`, type: "kitchen", photo: `data:${n}`, walls: "0,4", color: "#ABCDEF" })
    store().setItem(
      STORAGE_KEY,
      JSON.stringify({ room: room(0), otherRooms: [{ junk: true }, ...Array.from({ length: 14 }, (_, n) => room(n + 1)), "x"] }),
    )
    expect(allRooms(load(store))).toHaveLength(MAX_ROOMS)
  })

  it("never lists two rooms with the same id", () => {
    const store = fakeStore()
    const room = { id: "same", type: "kitchen", photo: "data:x", walls: "0,4", color: "#ABCDEF" }
    store().setItem(STORAGE_KEY, JSON.stringify({ room, otherRooms: [room, { ...room, photo: "data:y" }] }))
    const back = load(store)
    expect(new Set(allRooms(back).map((r) => r.id)).size).toBe(3)
  })
})
