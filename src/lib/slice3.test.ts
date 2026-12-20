// Slice 3: try any color you want.
import { describe, expect, it } from "vitest"
import { colorName, RECOMMENDED } from "../data/colors"
import { cleanTyped, hexToHsv, hsvToHex, onRing, onWheel, readTyped, typedHex } from "./color"
import { hexToRgb, shrink } from "./paint"
import { editWalls, finishRoom, landOn, load, openHome, RECENT_LIMIT, save, STORAGE_KEY, type HomeState } from "./rooms"

function fakeStore() {
  const items = new Map<string, string>()
  return () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  })
}

const start = () => finishRoom("living room", "data:photo", "0,4")
const color = (n: number) => "#" + n.toString(16).padStart(6, "0").toUpperCase()
const landing = (hexes: string[], from: HomeState = start()) => hexes.reduce(landOn, from)

describe("the color wheel", () => {
  const green = hexToHsv("#76A160")

  it("turns any color into wheel positions and back", () => {
    for (const hex of ["#76A160", "#000000", "#FFFFFF", "#FF0000", "#1F2326", "#A7B8C2"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })

  it("picks the color by direction and its strength by distance from the middle", () => {
    expect(hsvToHex(onWheel({ h: 0, s: 0, v: 1 }, 0, -100, 100))).toBe("#FF0000")
    expect(hsvToHex(onWheel({ h: 0, s: 0, v: 1 }, 0, 0, 100))).toBe("#FFFFFF")
    expect(onWheel(green, 300, 0, 100).s).toBe(1)
  })

  it("goes from darkest at the top of the ring to lightest at the bottom, on either side", () => {
    expect(onRing(green, 0, -50).v).toBeCloseTo(0)
    expect(onRing(green, 0, 50).v).toBeCloseTo(1)
    expect(onRing(green, 50, 0).v).toBeCloseTo(0.5)
    expect(onRing(green, -50, 0).v).toBeCloseTo(0.5)
  })
})

describe("typing a color number", () => {
  it("counts once it's six characters, with or without #", () => {
    expect(typedHex("76a160")).toBe("#76A160")
    expect(typedHex(" #76A160 ")).toBe("#76A160")
    expect(typedHex("#76A16")).toBeNull()
    expect(typedHex("")).toBeNull()
  })

  it("ignores anything that can't be in a color number", () => {
    expect(cleanTyped("#zz12-34!567899")).toBe("123456")
  })
})

describe("pasting into Color #", () => {
  it("finds a real color number among other words", () => {
    for (const text of ["Color #76A160", "0x76A160", "#76a160;", "  76A160 "]) {
      expect(readTyped(text)).toEqual({ hex: "#76A160" })
    }
  })

  it("leaves the field alone for anything else", () => {
    for (const text of ["rgb(118, 161, 96)", "#76A1601", "sage green", "#12z"]) expect(readTyped(text)).toBeNull()
  })

  it("keeps what you've typed so far", () => {
    expect(readTyped("#76a")).toEqual({ digits: "76A" })
    expect(readTyped("")).toEqual({ digits: "" })
  })
})

describe("recently viewed", () => {
  it("lists what you landed on, newest first", () => {
    expect(landing([color(1), color(2), color(3)]).data.recent).toEqual([color(3), color(2), color(1)])
  })

  it("moves a repeat to the front instead of listing it twice", () => {
    const state = landing([color(1), color(2), color(3), color(2)])
    expect(state.data.recent).toEqual([color(2), color(3), color(1)])
    expect(landing([color(2).toLowerCase()], state).data.recent).toHaveLength(3)
  })

  it("keeps the last 20 and drops the oldest", () => {
    const state = landing(Array.from({ length: 21 }, (_, i) => color(i + 1)))
    expect(state.data.recent).toHaveLength(RECENT_LIMIT)
    expect(state.data.recent![0]).toBe(color(21))
    expect(state.data.recent).not.toContain(color(1))
  })

  it("starts empty: Done on a new photo isn't landing on a color", () => {
    expect(start().data.recent ?? []).toEqual([])
  })

  it("is one list that stays through a new photo and edited walls", () => {
    const state = landing([color(1), color(2)])
    const newRoom = finishRoom("kitchen", "data:other", "0,4", undefined, state.data.recent)
    expect(newRoom.data.recent).toEqual(state.data.recent)
    expect(editWalls(state, "1,3").data.recent).toEqual(state.data.recent)
  })

  it("is still there after a refresh, with the room's last color", () => {
    const store = fakeStore()
    save(store, landing([color(1), color(2)]).data)
    const back = openHome(load(store))
    expect(back.data.recent).toEqual([color(2), color(1)])
    expect(back.data.room?.color).toBe(color(2))
  })

  it("drops anything unreadable from what was saved", () => {
    const store = fakeStore()
    store().setItem(STORAGE_KEY, JSON.stringify({ room: null, recent: [color(1), "pink", 7, null] }))
    expect(load(store).recent).toEqual([color(1)])
  })
})

describe("names and the selected swatch", () => {
  const first = RECOMMENDED["living room"][3]

  it("names an exact recommended number, and calls anything else Custom color", () => {
    expect(colorName(landing([first.hex]).data.room!.color)).toBe(first.name)
    const [r, g, b] = hexToRgb(first.hex)
    const nudged = color(((r << 16) | (g << 8) | b) + 1)
    expect(colorName(landing([nudged]).data.room!.color)).toBe("Custom color")
  })
})

describe("thumbnails", () => {
  it("uses a smaller copy of the room and its walls", () => {
    const photo = { width: 100, height: 60, data: new Uint8ClampedArray(100 * 60 * 4).fill(200) }
    const mask = Uint8Array.from({ length: 6000 }, (_, i) => (i % 100 < 50 ? 1 : 0))
    const small = shrink(photo, mask, 50)
    expect([small.photo.width, small.photo.height]).toEqual([50, 30])
    expect(small.mask[0]).toBe(1)
    expect(small.mask[49]).toBe(0)
  })
})
