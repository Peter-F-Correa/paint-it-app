// Slice 2: fix up your walls and see them full screen.
import { describe, expect, it } from "vitest"
import { fullScreenLayout } from "./fullScreen"
import { editWalls, finishRoom, landOn, load, openHome, save } from "./rooms"
import {
  brushPatches,
  combine,
  packMask,
  packPatch,
  unpackPatch,
  redo,
  startHistory,
  step,
  stroke,
  tapWall,
  undo,
  unpackMask,
  type History,
} from "./walls"

const W = 100
const SIZE = W * W
/** A square block of marked pixels. */
function block(left: number, top: number, side: number) {
  const mask = new Uint8Array(SIZE)
  for (let y = top; y < top + side; y++) mask.fill(1, y * W + left, y * W + left + side)
  return mask
}
const at = (x: number, y: number) => y * W + x
const marked = (h: History) => combine(h.now, SIZE)

describe("the brush", () => {
  const line = (radius: number) => {
    const painted = new Uint8Array(SIZE)
    stroke(painted, W, { x: 10, y: 50 }, { x: 60, y: 50 }, radius, 1)
    return painted
  }

  it("paints an unbroken line as wide as its size", () => {
    expect(line(5)[at(35, 50)]).toBe(1)
    expect(line(5)[at(35, 54)]).toBe(1)
    expect(line(5)[at(35, 57)]).toBe(0)
    expect(line(10)[at(35, 57)]).toBe(1)
  })

  it("stays inside the photo", () => {
    const painted = new Uint8Array(SIZE)
    stroke(painted, W, { x: -20, y: -20 }, { x: 0, y: 50 }, 8, 1)
    expect(painted[at(0, 50)]).toBe(1)
    expect(painted[at(99, 49)]).toBe(0)
  })

  it("adds to the walls and erases from them", () => {
    const added = brushPatches([], line(5), "add")
    expect(combine(added, SIZE)[at(35, 50)]).toBe(1)
    const rubbed = new Uint8Array(SIZE)
    stroke(rubbed, W, { x: 35, y: 40 }, { x: 35, y: 60 }, 5, 1)
    const erased = combine(brushPatches(added, rubbed, "erase"), SIZE)
    expect(erased[at(35, 50)]).toBe(0)
    expect(erased[at(15, 50)]).toBe(1)
  })

  it("counts no step when a stroke changes nothing", () => {
    const patches = [block(0, 0, 40)]
    expect(brushPatches(patches, block(5, 5, 5), "add")).toBe(patches)
    expect(brushPatches(patches, block(60, 60, 5), "erase")).toBe(patches)
  })

  it("leaves no walls behind when everything is erased, so Done grays out", () => {
    expect(brushPatches([block(0, 0, 40)], block(0, 0, 40), "erase")).toEqual([])
  })
})

describe("undo and redo", () => {
  const tap = (h: History, patch: Uint8Array) => step(h, tapWall(h.now, patch.indexOf(1), () => patch))
  const four = [block(0, 0, 10), block(20, 0, 10), block(40, 0, 10), block(60, 0, 10)]
  const all = () => four.reduce(tap, startHistory([]))

  it("goes back exactly one step each time", () => {
    const h = undo(undo(undo(all())))
    expect(h.now).toEqual([four[0]])
  })

  it("goes no further back than when the screen opened", () => {
    const opened = startHistory([four[0]])
    expect(undo(opened)).toBe(opened)
    expect(undo(undo(undo(tap(opened, four[1])))).now).toEqual([four[0]])
  })

  it("removes only the new selection after undoing and making another", () => {
    const h = undo(tap(undo(all()), block(80, 80, 10)))
    expect(h.now).toEqual(four.slice(0, 3))
    expect(redo(h).now).toHaveLength(4)
    expect(marked(redo(h))[at(85, 85)]).toBe(1)
  })

  it("redoes what was undone, until you do something new", () => {
    const undone = undo(all())
    expect(redo(undone).now).toHaveLength(4)
    expect(tap(undone, block(80, 80, 10)).future).toEqual([])
  })
})

describe("editing a room's walls", () => {
  const walls = () => combine([block(0, 0, 40), block(50, 50, 40)], SIZE)

  it("treats the two sides as separate walls once erasing has cut them apart", () => {
    const line = new Uint8Array(SIZE)
    stroke(line, W, { x: 30, y: 0 }, { x: 30, y: 99 }, 2, 1)
    const cut = brushPatches([block(0, 0, 60)], line, "erase")
    const after = combine(tapWall(cut, at(5, 5), () => block(0, 0, 60), W), SIZE)
    expect(after[at(5, 5)]).toBe(0)
    expect(after[at(50, 5)]).toBe(1)
  })

  it("keeps touching walls separate after saving", () => {
    const patches = [block(0, 0, 40), block(40, 0, 40)]
    const items = new Map<string, string>()
    const store = () => ({
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
    })
    save(store, finishRoom("kitchen", "data:photo", packMask(combine(patches, SIZE)), patches.map(packMask)).data)
    const back = openHome(load(store)).data.room!.patches!.map((p) => unpackMask(p, SIZE))
    const after = combine(tapWall(back, at(50, 5), () => block(40, 0, 40), W), SIZE)
    expect(after[at(50, 5)]).toBe(0)
    expect(after[at(5, 5)]).toBe(1)
  })

  it("saves new walls with the same photo and color, and they're there after a refresh", () => {
    const items = new Map<string, string>()
    const store = () => ({
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
    })
    const first = landOn(finishRoom("kitchen", "data:photo", packMask(walls())), "#123456")
    save(store, first.data)
    save(store, editWalls(first, packMask(block(0, 0, 5))).data)
    const room = openHome(load(store)).data.room!
    expect(room).toMatchObject({ type: "kitchen", photo: "data:photo", color: "#123456" })
    expect(unpackMask(room.walls, SIZE)).toEqual(block(0, 0, 5))
  })
})

describe("tapping a wall you brushed on", () => {
  // A tapped wall, with two strokes hanging off it, one brushed onto the other.
  const wall = block(0, 0, 40)
  const withStrokes = () => brushPatches(brushPatches([wall], block(30, 30, 30), "add"), block(55, 55, 30), "add")
  // The wall finder sees the wall under your finger, whatever is marked.
  const left = (patches: Uint8Array[], index: number) => combine(tapWall(patches, index, () => wall, W), SIZE)

  it("clears the wall and everything brushed onto it", () => {
    expect(left(withStrokes(), at(5, 5)).includes(1)).toBe(false)
  })

  it("does the same when you tap the brushed part", () => {
    expect(left(withStrokes(), at(80, 80)).includes(1)).toBe(false)
  })

  it("keeps another tapped wall and a separate stroke", () => {
    const other = block(40, 0, 25)
    const patches = brushPatches([wall, other], block(70, 70, 25), "add")
    const after = left(patches, at(5, 5))
    expect(after[at(50, 5)]).toBe(1)
    expect(after[at(80, 80)]).toBe(1)
  })

  it("still knows what was brushed after saving", () => {
    const back = withStrokes().map((p) => unpackPatch(packPatch(p), SIZE))
    expect(left(back, at(5, 5)).includes(1)).toBe(false)
  })
})

describe("tapping when one tap marked two walls", () => {
  const first = block(0, 0, 40)
  const second = block(40, 0, 40)
  const both = combine([first, second], SIZE)

  it("clears only the wall you tap", () => {
    const after = combine(tapWall([both], at(5, 5), () => first, W), SIZE)
    expect(after).toEqual(second)
  })

  it("leaves no stray bits behind", () => {
    const messy = combine([first, block(42, 10, 3)], SIZE)
    expect(combine(tapWall([messy], at(5, 5), () => first, W), SIZE).includes(1)).toBe(false)
  })
})

describe("full screen", () => {
  it("uses a slim side gap, like a phone held sideways", () => {
    expect(fullScreenLayout(750, 390, 1000, 644)).toMatchObject({ controls: "sides" })
  })

  it("puts the controls above and below a wide photo on an upright phone", () => {
    expect(fullScreenLayout(390, 844, 1000, 750)).toMatchObject({ width: 390, controls: "bars" })
  })

  it("puts them beside the photo on a wide screen", () => {
    expect(fullScreenLayout(844, 390, 750, 1000)).toMatchObject({ height: 390, controls: "sides" })
  })

  it("lays them over the photo only when it fills the screen", () => {
    expect(fullScreenLayout(390, 700, 563, 1000)).toMatchObject({ controls: "over" })
  })
})
