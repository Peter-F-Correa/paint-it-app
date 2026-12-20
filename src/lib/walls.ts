// The marked walls: a list of tapped patches while marking, one mask once saved.

const SPECK = 500 // scraps smaller than this go along with the piece you tap

/** The marked pixels joined to a starting one. */
function joined(mask: Uint8Array, width: number, first: number) {
  const area = [first]
  const seen = new Uint8Array(mask.length)
  seen[first] = 1
  for (let head = 0; head < area.length; head++) {
    const i = area[head]
    const x = i % width
    for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (n < 0 || n >= mask.length || !mask[n] || seen[n]) continue
      seen[n] = 1
      area.push(n)
    }
  }
  return area
}

// Which patches were painted by hand with the brush, as opposed to tapped.
const brushed = new WeakSet<Uint8Array>()
const BRUSH_MARK = "+"

/** Packs one patch, remembering whether it was brushed. */
export function packPatch(patch: Uint8Array): string {
  return (brushed.has(patch) ? BRUSH_MARK : "") + packMask(patch)
}

export function unpackPatch(packed: string, size: number): Uint8Array {
  if (!packed.startsWith(BRUSH_MARK)) return unpackMask(packed, size)
  const patch = unpackMask(packed.slice(1), size)
  brushed.add(patch)
  return patch
}

const SAME_WALL = 0.85 // a patch this much inside the tapped wall was only ever that wall
const SCRAP = 0.01 // leftovers beside a cleared wall smaller than this share of the photo go too

const size = (mask: Uint8Array) => mask.reduce((sum, v) => sum + (v ? 1 : 0), 0)

/** A mask and everything within a few pixels of it. */
function widened(mask: Uint8Array, width: number, by: number) {
  let out = mask
  for (let n = 0; n < by; n++) {
    const next = out.slice()
    for (let i = 0; i < out.length; i++) {
      if (out[i]) continue
      if (out[i - 1] || out[i + 1] || out[i - width] || out[i + width]) next[i] = 1
    }
    out = next
  }
  return out
}

/** What to clear when you tap highlight: the wall under your finger and what was brushed onto it. */
function unmarked(patches: Uint8Array[], index: number, wall: Uint8Array, width: number) {
  const gone = wall.slice()
  const add = (patch: Uint8Array) => {
    for (let i = 0; i < gone.length; i++) if (patch[i]) gone[i] = 1
  }

  // A tap that only ever marked this wall goes entirely, stray bits included.
  // One that spilled onto other walls keeps them.
  for (const patch of patches) {
    if (brushed.has(patch) || !patch[index]) continue
    const outside = patch.reduce((sum, v, i) => sum + (v && !wall[i] ? 1 : 0), 0)
    if (outside <= size(patch) * (1 - SAME_WALL)) add(patch)
  }

  // Strokes on the wall go with it, and strokes brushed onto those.
  const waiting = new Set(patches.filter((patch) => brushed.has(patch)))
  for (let more = true; more; ) {
    more = false
    const near = widened(gone, width, 1)
    for (const patch of waiting) {
      if (!patch[index] && !patch.some((v, i) => v && near[i])) continue
      add(patch)
      waiting.delete(patch)
      more = true
    }
  }

  // Sweep up small bits of highlight left along the edges.
  const left = combine(patches, gone.length)
  for (let i = 0; i < left.length; i++) if (gone[i]) left[i] = 0
  const beside = widened(gone, width, 3)
  const seen = new Uint8Array(left.length)
  const limit = Math.max(SPECK, left.length * SCRAP)
  for (let first = 0; first < left.length; first++) {
    if (!left[first] || seen[first]) continue
    const scrap = joined(left, width, first)
    for (const i of scrap) seen[i] = 1
    if (scrap.length < limit && scrap.some((i) => beside[i])) for (const i of scrap) gone[i] = 1
  }
  return gone
}

const THIN = 2 // in photo pixels, from each side

/**
 * The highlight that belongs to the wall under your finger. Erasing a gap separates walls,
 * and so does anything thinner than a few pixels, such as a sliver along a baseboard.
 */
function reachable(patches: Uint8Array[], index: number, width: number) {
  const all = combine(patches, patches[0].length)
  const outside = widened(all.map((v) => (v ? 0 : 1)), width, THIN)
  const solid = all.map((v, i) => (v && !outside[i] ? 1 : 0))
  const limit = Math.max(SPECK, all.length * SCRAP)

  // Number the solid pieces big enough to be walls, then spread each over the highlight beside it.
  const wall = new Int32Array(all.length)
  const queue: number[] = []
  const seen = new Uint8Array(all.length)
  let walls = 0
  for (let first = 0; first < all.length; first++) {
    if (!solid[first] || seen[first]) continue
    const piece = joined(solid, width, first)
    for (const i of piece) seen[i] = 1
    if (piece.length < limit && !piece.includes(index)) continue
    walls++
    for (const i of piece) {
      wall[i] = walls
      queue.push(i)
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]
    const x = i % width
    for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (n < 0 || n >= all.length || !all[n] || wall[n]) continue
      wall[n] = wall[i]
      queue.push(n)
    }
  }

  // Bits that touch no wall go along with the tap.
  const mine = wall[index]
  const here = all.map((v, i) => (v && (!wall[i] || wall[i] === mine) ? 1 : 0))
  if (!here[index]) for (const i of joined(all, width, index)) here[i] = 1
  return here
}

/**
 * Tapping a marked spot unmarks the wall there; tapping anywhere else marks a new one.
 * `find` is the wall finder's answer for the tapped spot.
 */
export function tapWall(patches: Uint8Array[], index: number, find: () => Uint8Array, width?: number): Uint8Array[] {
  if (!patches.some((patch) => patch[index])) return [...patches, find()]
  if (!width) return patches.filter((patch) => !patch[index])

  // Highlight on the far side of an erased line is another wall, so it's left alone.
  const here = reachable(patches, index, width)
  const near = patches.map((patch) => {
    const part = patch.map((v, i) => v & here[i])
    if (brushed.has(patch)) brushed.add(part)
    return part
  })
  const wall = find().map((v, i) => v & here[i])
  const gone = unmarked(near, index, wall, width)
  return patches.flatMap((patch) => {
    if (!patch.some((v, i) => v && gone[i])) return [patch]
    const rest = patch.slice()
    for (let i = 0; i < rest.length; i++) if (gone[i]) rest[i] = 0
    if (!hasWall(rest)) return []
    if (brushed.has(patch)) brushed.add(rest)
    return [rest]
  })
}

export function combine(patches: Uint8Array[], size: number): Uint8Array {
  const mask = new Uint8Array(size)
  for (const patch of patches) {
    for (let i = 0; i < size; i++) if (patch[i]) mask[i] = 1
  }
  return mask
}

/** Done stays grayed out until this is true. */
export function hasWall(mask: Uint8Array): boolean {
  return mask.includes(1)
}

// Saved as run lengths ("unmarked, marked, unmarked, ...") so it takes little room.
export function packMask(mask: Uint8Array): string {
  const runs: string[] = []
  let value = 0
  let length = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== value) {
      runs.push(length.toString(36))
      value = mask[i]
      length = 0
    }
    length++
  }
  runs.push(length.toString(36))
  return runs.join(",")
}

export function unpackMask(packed: string, size: number): Uint8Array {
  const mask = new Uint8Array(size)
  let at = 0
  let value = 0
  for (const run of packed.split(",")) {
    const length = parseInt(run, 36)
    if (value) mask.fill(1, at, at + length)
    at += length
    value = value ? 0 : 1
  }
  return mask
}

export type Point = { x: number; y: number }

/** Fills a round-ended brush line from one point to the next. */
export function stroke(mask: Uint8Array, width: number, from: Point, to: Point, radius: number, value: 0 | 1) {
  const height = mask.length / width
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = dx * dx + dy * dy
  const top = Math.max(0, Math.floor(Math.min(from.y, to.y) - radius))
  const bottom = Math.min(height - 1, Math.ceil(Math.max(from.y, to.y) + radius))
  const left = Math.max(0, Math.floor(Math.min(from.x, to.x) - radius))
  const right = Math.min(width - 1, Math.ceil(Math.max(from.x, to.x) + radius))
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const px = x + 0.5 - from.x
      const py = y + 0.5 - from.y
      const t = length ? Math.min(1, Math.max(0, (px * dx + py * dy) / length)) : 0
      if ((px - t * dx) ** 2 + (py - t * dy) ** 2 <= radius * radius) mask[y * width + x] = value
    }
  }
}

export type Brush = "add" | "erase"

/** The walls after a finished brush stroke. The same list comes back if nothing changed. */
export function brushPatches(patches: Uint8Array[], painted: Uint8Array, brush: Brush): Uint8Array[] {
  if (brush === "add") {
    const marked = combine(patches, painted.length)
    if (!painted.some((v, i) => v && !marked[i])) return patches
    brushed.add(painted)
    return [...patches, painted]
  }
  const spots: number[] = []
  painted.forEach((v, i) => v && spots.push(i))
  let changed = false
  const next = patches.map((patch) => {
    if (!spots.some((i) => patch[i])) return patch
    changed = true
    const rest = patch.slice()
    for (const i of spots) rest[i] = 0
    if (brushed.has(patch)) brushed.add(rest)
    return rest
  })
  return changed ? next.filter(hasWall) : patches
}

/** Every step taken since Mark your walls opened, for Undo and Redo. */
export type History = { past: Uint8Array[][]; now: Uint8Array[]; future: Uint8Array[][] }

export function startHistory(now: Uint8Array[]): History {
  return { past: [], now, future: [] }
}

export function step(history: History, next: Uint8Array[]): History {
  if (next === history.now) return history
  return { past: [...history.past, history.now], now: next, future: [] }
}

export function undo(history: History): History {
  const before = history.past.at(-1)
  if (!before) return history
  return { past: history.past.slice(0, -1), now: before, future: [history.now, ...history.future] }
}

export function redo(history: History): History {
  const [next, ...rest] = history.future
  if (!next) return history
  return { past: [...history.past, history.now], now: next, future: rest }
}
