// Slice 1: paint the walls of your own room.
import { describe, expect, it } from "vitest"
import { colorName, RECOMMENDED, ROOM_TYPES } from "../data/colors"
import { hexToRgb, luminance, paint, tint } from "./paint"
import { finishRoom, landOn, load, openHome, save, STORAGE_KEY } from "./rooms"
import { findPatch, prepare, type Pixels } from "./wallFinder"
import { combine, hasWall, packMask, tapWall, unpackMask } from "./walls"

const W = 40
const H = 20

/** A test room: a pale wall on the left (with a shadow lower down) and a brown floor on the right. */
function testRoom(): Pixels {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const wall = y < 10 ? [220, 220, 220] : [217, 217, 217]
      const shadow = y >= 15 ? [150, 150, 150] : wall
      data.set([...(x < 20 ? shadow : [140, 90, 50]), 255], (y * W + x) * 4)
    }
  }
  return { width: W, height: H, data }
}

const at = (x: number, y: number) => y * W + x

function fakeStore() {
  const items = new Map<string, string>()
  return () => ({
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
  })
}

describe("marking walls", () => {
  const prepared = prepare(testRoom())
  const find = (x: number, y: number) => () => findPatch(prepared, x, y)

  it("marks the connected, similar-colored patch only", () => {
    const patch = findPatch(prepared, 5, 5)
    expect(patch[at(5, 5)]).toBe(1)
    expect(patch[at(15, 12)]).toBe(1)
    expect(patch[at(30, 5)]).toBe(0)
  })

  it("adds with each tap and unmarks a marked patch", () => {
    let patches = tapWall([], at(5, 5), find(5, 5))
    patches = tapWall(patches, at(30, 5), find(30, 5))
    expect(patches).toHaveLength(2)
    patches = tapWall(patches, at(6, 6), find(6, 6))
    expect(patches).toHaveLength(1)
    const mask = combine(patches, W * H)
    expect(mask[at(5, 5)]).toBe(0)
    expect(mask[at(30, 5)]).toBe(1)
  })

  it("keeps Done grayed out until a wall is marked", () => {
    expect(hasWall(combine([], W * H))).toBe(false)
    expect(hasWall(findPatch(prepared, 5, 5))).toBe(true)
  })

  it("tints marked walls blue and leaves the rest", () => {
    const photo = testRoom()
    const out = tint(photo, findPatch(prepared, 5, 5))
    expect(out[at(5, 5) * 4 + 2]).toBeGreaterThan(out[at(5, 5) * 4])
    expect(out[at(30, 5) * 4]).toBe(140)
  })

  it("saves marked walls and gets the same ones back", () => {
    const mask = findPatch(prepared, 30, 5)
    expect(unpackMask(packMask(mask), W * H)).toEqual(mask)
  })
})

describe("painting", () => {
  const photo = testRoom()
  // The whole left wall, shadow included.
  const mask = Uint8Array.from({ length: W * H }, (_, i) => (i % W < 20 ? 1 : 0))
  const out = paint(photo, mask, "#3F5B4C")
  const rgb = (x: number, y: number) => Array.from(out.slice(at(x, y) * 4, at(x, y) * 4 + 3))

  it("matches the swatch exactly at the brightest spot", () => {
    expect(rgb(5, 5)).toEqual(hexToRgb("#3F5B4C"))
  })

  it("keeps shadows darker in the same proportion", () => {
    const shadowRatio = luminance(...(rgb(5, 18) as [number, number, number])) / luminance(...hexToRgb("#3F5B4C"))
    expect(shadowRatio).toBeCloseTo(luminance(150, 150, 150) / luminance(220, 220, 220), 1)
  })

  it("leaves everything that isn't a wall as uploaded", () => {
    expect(rgb(30, 5)).toEqual([140, 90, 50])
  })
})

describe("built-in colors", () => {
  it("has 16 colors per room type, running light to dark, all with a name and why", () => {
    for (const type of ROOM_TYPES) {
      const colors = RECOMMENDED[type]
      expect(colors).toHaveLength(16)
      const light = colors.map((c) => luminance(...hexToRgb(c.hex)))
      // The living room follows the mockup: whites to darks, then a tan run and a green run.
      const runs = type === "living room" ? [light.slice(0, 8), light.slice(8, 12), light.slice(12)] : [light]
      for (const run of runs) expect(run).toEqual([...run].sort((a, b) => b - a))
      expect(colors.every((c) => c.name && c.why && /^#[0-9A-F]{6}$/.test(c.hex))).toBe(true)
    }
  })

  it("names every preloaded color uniquely, and calls anything else Custom color", () => {
    const all = Object.values(RECOMMENDED).flat()
    expect(new Set(all.map((c) => c.name)).size).toBe(80)
    expect(new Set(all.map((c) => c.hex)).size).toBe(80)
    expect(colorName(all[0].hex)).toBe(all[0].name)
    expect(colorName("#123456")).toBe("Custom color")
  })
})

describe("your room", () => {
  const done = () => finishRoom("bedroom", "data:photo", "0,4")

  it("starts a new room on the first color for its type, on After", () => {
    expect(done().data.room?.color).toBe(RECOMMENDED.bedroom[0].hex)
    expect(done().view).toBe("after")
  })

  it("flips to After when you land on a color", () => {
    const hex = RECOMMENDED.bedroom[5].hex
    const next = landOn({ ...done(), view: "before" }, hex)
    expect(next.view).toBe("after")
    expect(next.data.room?.color).toBe(hex)
  })

  it("comes back with the same room and color, on After", () => {
    const store = fakeStore()
    const hex = RECOMMENDED.bedroom[7].hex
    expect(save(store, landOn(done(), hex).data)).toBe(true)
    const back = openHome(load(store))
    expect(back.data.room).toMatchObject({ type: "bedroom", photo: "data:photo", color: hex })
    expect(back.view).toBe("after")
  })

  it("says so when the browser won't save, instead of breaking", () => {
    const blocked = () => {
      throw new Error("blocked")
    }
    expect(save(blocked, done().data)).toBe(false)
    expect(load(blocked)).toEqual({ room: null })
  })

  it("starts empty if the saved room is incomplete", () => {
    for (const room of [{}, "x", { type: "bedroom", photo: "data:photo" }]) {
      const store = fakeStore()
      store().setItem(STORAGE_KEY, JSON.stringify({ room }))
      expect(load(store)).toEqual({ room: null })
    }
  })

  it("starts empty if what was saved is unreadable", () => {
    const store = fakeStore()
    store().setItem(STORAGE_KEY, "not json")
    expect(load(store)).toEqual({ room: null })
  })
})

describe("finding one wall", () => {
  it("stops at a soft corner between two walls of the same paint", () => {
    const width = 60
    const height = 40
    const data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // The right wall is a little darker, fading in over a few pixels.
        const v = 230 - 3.2 * Math.min(6, Math.max(0, x - 27))
        data.set([v, v, v, 255], (y * width + x) * 4)
      }
    }
    const patch = findPatch(prepare({ width, height, data }), 10, 20)
    expect(patch[20 * width + 20]).toBe(1)
    expect(patch[20 * width + 45]).toBe(0)
  })
})

describe("faint lines and glare", () => {
  const size = 100
  /** A square test picture, colored pixel by pixel. */
  function picture(color: (x: number, y: number) => number[]): Pixels {
    const data = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) data.set([...color(x, y), 255], (y * size + x) * 4)
    }
    return { width: size, height: size, data }
  }
  const gray = (v: number) => [v, v, v]
  const tapped = (photo: Pixels) => findPatch(prepare(photo), 50, 80)

  it("keeps color out of the ceiling when its line fades out near the photo's edge", () => {
    const patch = tapped(picture((x, y) => gray(y < 40 ? 215 - 15 * Math.min(1, Math.max(0, (x - 10) / 10)) : 215)))
    expect(patch[70 * size + 50]).toBe(1)
    expect(patch[10 * size + 50]).toBe(0)
  })

  it("fills a soft glare spot", () => {
    const patch = tapped(
      picture((x, y) => {
        const glow = Math.max(0, 1 - Math.hypot(x - 50, y - 30) / 20)
        return [180 + 40 * glow, 180, 180]
      }),
    )
    expect(patch[30 * size + 50]).toBe(1)
  })

  it("leaves a socket unmarked", () => {
    const patch = tapped(picture((x, y) => gray(x >= 44 && x < 56 && y >= 30 && y < 42 ? 130 : 210)))
    expect(patch[36 * size + 50]).toBe(0)
    expect(patch[36 * size + 20]).toBe(1)
  })
})
