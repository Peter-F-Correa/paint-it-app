// Slice 4: save your favorite colors.
import { describe, expect, it } from "vitest"
import {
  clearRecent,
  editWalls,
  finishRoom,
  landOn,
  load,
  openHome,
  removeRecent,
  removeSaved,
  save,
  saveColor,
  STORAGE_KEY,
  type HomeState,
} from "./rooms"

function fakeStore() {
  const items = new Map<string, string>()
  return () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  })
}

const start = () => finishRoom("living room", "data:photo", "0,4")
const saving = (state: HomeState, ...hexes: string[]) => hexes.reduce((s, hex) => saveColor(landOn(s, hex)), state)

describe("Save color", () => {
  it("adds the color on the walls, newest first", () => {
    const state = saving(start(), "#111111", "#222222", "#333333")
    expect(state.data.saved).toEqual(["#333333", "#222222", "#111111"])
  })

  it("does nothing for a color that's already saved", () => {
    const once = saving(start(), "#111111", "#222222")
    const again = saveColor(landOn(once, "#111111"))
    expect(again.data.saved).toEqual(["#222222", "#111111"])
    expect(saveColor(landOn(once, "#111111".toLowerCase())).data.saved).toEqual(["#222222", "#111111"])
  })

  it("is the only thing that adds: landing on a color doesn't save it", () => {
    const state = landOn(landOn(start(), "#111111"), "#222222")
    expect(state.data.saved ?? []).toEqual([])
    expect(state.data.recent).toEqual(["#222222", "#111111"])
  })

  it("starts empty, with the first recommended color on the walls but not saved", () => {
    expect(start().data.saved ?? []).toEqual([])
  })
})

describe("tapping a saved color", () => {
  it("paints the walls, joins Recently viewed and stays saved", () => {
    const state = landOn(saving(start(), "#111111", "#222222"), "#111111")
    expect(state.data.room?.color).toBe("#111111")
    expect(state.data.recent?.[0]).toBe("#111111")
    expect(state.data.saved).toEqual(["#222222", "#111111"])
    expect(state.view).toBe("after")
  })

  it("moves it to the front of Recently viewed instead of listing it twice", () => {
    const state = landOn(saving(start(), "#111111", "#222222"), "#111111")
    expect(state.data.recent).toEqual(["#111111", "#222222"])
  })
})

describe("removing a saved color", () => {
  it("takes it out, with nothing else changing", () => {
    const state = saving(start(), "#111111", "#222222")
    const removed = removeSaved(state, "#111111")
    expect(removed.data.saved).toEqual(["#222222"])
    expect(removed.data.recent).toEqual(state.data.recent)
    expect(removed.data.room).toEqual(state.data.room)
  })

  it("leaves Recently viewed alone", () => {
    const removed = removeSaved(saving(start(), "#111111"), "#111111")
    expect(removed.data.saved).toEqual([])
    expect(removed.data.recent).toEqual(["#111111"])
  })

  it("can be saved again afterwards", () => {
    const state = saveColor(removeSaved(saving(start(), "#111111"), "#111111"))
    expect(state.data.saved).toEqual(["#111111"])
  })
})

describe("saved colors are kept", () => {
  it("through a new photo and edited walls", () => {
    const state = saving(start(), "#111111")
    expect(finishRoom("kitchen", "data:other", "0,4", undefined, state.data.recent, state.data.saved).data.saved).toEqual(["#111111"])
    expect(editWalls(state, "1,3").data.saved).toEqual(["#111111"])
  })

  it("after a refresh, newest first", () => {
    const store = fakeStore()
    save(store, saving(start(), "#111111", "#222222").data)
    expect(openHome(load(store)).data.saved).toEqual(["#222222", "#111111"])
  })

  it("and removing one stays removed after a refresh", () => {
    const store = fakeStore()
    save(store, removeSaved(saving(start(), "#111111", "#222222"), "#111111").data)
    expect(load(store).saved).toEqual(["#222222"])
  })

  it("even if the room is unreadable", () => {
    const store = fakeStore()
    store().setItem(STORAGE_KEY, JSON.stringify({ room: "x", saved: ["#abcdef"] }))
    expect(load(store)).toMatchObject({ room: null, saved: ["#ABCDEF"] })
  })

  it("dropping anything unreadable or listed twice", () => {
    const store = fakeStore()
    store().setItem(STORAGE_KEY, JSON.stringify({ room: null, saved: ["#111111", "pink", 7, null, "#111111", "#aaaaaa"] }))
    expect(load(store).saved).toEqual(["#111111", "#AAAAAA"])
  })
})

describe("removing from Recently viewed", () => {
  const tried = () => landOn(landOn(landOn(saving(start(), "#111111"), "#222222"), "#333333"), "#444444")

  it("takes out just the one color, and the walls and Saved colors stay", () => {
    const state = removeRecent(tried(), "#333333")
    expect(state.data.recent).toEqual(["#444444", "#222222", "#111111"])
    expect(state.data.saved).toEqual(["#111111"])
    expect(state.data.room?.color).toBe("#444444")
  })

  it("Clear all empties the list and nothing else", () => {
    const state = clearRecent(tried())
    expect(state.data.recent).toEqual([])
    expect(state.data.saved).toEqual(["#111111"])
    expect(state.data.room?.color).toBe("#444444")
  })

  it("starts the list again from the next color you land on", () => {
    expect(landOn(clearRecent(tried()), "#555555").data.recent).toEqual(["#555555"])
  })

  it("stays cleared and stays removed after a refresh", () => {
    const store = fakeStore()
    save(store, clearRecent(tried()).data)
    expect(load(store).recent).toEqual([])
    save(store, removeRecent(tried(), "#222222").data)
    expect(load(store).recent).toEqual(["#444444", "#333333", "#111111"])
  })
})
