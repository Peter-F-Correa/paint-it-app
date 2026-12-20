// Finds the connected, similar-colored patch of wall around a tap.

export type Pixels = { width: number; height: number; data: Uint8ClampedArray }

/** Brightness and color of every pixel, lightly smoothed so photo grain doesn't stop the fill. */
export type Prepared = {
  width: number
  height: number
  y: Float32Array
  cb: Float32Array
  cr: Float32Array
  /** 1 where a line runs: a corner, a trim edge, the outline of a fixture. */
  edge: Uint8Array
}

// How different two touching pixels may be, and how far a patch may drift from the tapped spot.
const STEP_LIGHT = 3.5
const STEP_COLOR = 4
const SEED_LIGHT = 110
const SEED_COLOR = 16
// A line is where brightness or color changes sharply compared with its surroundings.
const EDGE_STRONG = 3 // change per pixel that starts a line
const EDGE_WEAK = 1.2 // change per pixel that carries a line on
const EDGE_MIN_LENGTH = 24 // shorter specks are photo grain, not an edge
const EDGE_LONG = 0.08 // share of the photo's shorter side that makes a line worth extending
const EDGE_REACH = 0.15 // how far a line may be carried on, as a share of the longer side
const EDGE_SNAP = 24 // how close counts as meeting another line, in pixels
const SLIVER_REACH = 10 // how near marked wall a leftover scrap must be, in pixels
const SLIVER_LIGHT = 16 // and how close to it in brightness
const SLIVER_COLOR = 6 // and in color
const SPOT_MAX = 0.02 // largest glare spot to fill, as a share of the photo

function blur(src: Float32Array, width: number, height: number) {
  const out = new Float32Array(src.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let n = 0
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
        for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
          sum += src[yy * width + xx]
          n++
        }
      }
      out[y * width + x] = sum / n
    }
  }
  return out
}

/**
 * A long line that fades out just short of another line or the photo's border lets color
 * slip around its end, so carry it straight on, but only if it then meets one of those.
 */
function extend(width: number, height: number, edge: Uint8Array, line: number[]) {
  const points = line.map((i) => [i % width, Math.floor(i / width)])
  const mean = (list: number[][], axis: number) => list.reduce((sum, p) => sum + p[axis], 0) / list.length
  /** Which way a set of points runs, as a unit step. */
  const direction = (list: number[][]) => {
    const mx = mean(list, 0)
    const my = mean(list, 1)
    let xx = 0
    let yy = 0
    let xy = 0
    for (const [x, y] of list) {
      xx += (x - mx) ** 2
      yy += (y - my) ** 2
      xy += (x - mx) * (y - my)
    }
    const angle = Math.atan2(2 * xy, xx - yy) / 2
    return [Math.cos(angle), Math.sin(angle)]
  }

  const [ux, uy] = direction(points)
  const along = ([x, y]: number[]) => x * ux + y * uy
  const sorted = points.slice().sort((a, b) => along(a) - along(b))
  const own = new Set(line)
  const reach = Math.round(Math.max(width, height) * EDGE_REACH)

  for (const ordered of [sorted, sorted.slice().reverse()]) {
    const end = ordered[0]
    const margin = Math.min(end[0], end[1], width - 1 - end[0], height - 1 - end[1])
    if (margin > Math.min(width, height) * 0.15) continue // only near the photo's border
    const near = ordered.filter(([x, y]) => Math.hypot(x - end[0], y - end[1]) <= 60)
    if (near.length < 12) continue
    let [dx, dy] = direction(near)
    if ((end[0] - mean(near, 0)) * dx + (end[1] - mean(near, 1)) * dy < 0) {
      dx = -dx
      dy = -dy
    }
    const added: number[] = []
    const draw = (i: number) => {
      edge[i] = 1
      if (i % width < width - 1) edge[i + 1] = 1
      if (i + width < edge.length) edge[i + width] = 1
    }
    /** A spot on some other line within a few pixels, or -1. */
    const nearby = (x: number, y: number) => {
      for (let r = 0; r <= EDGE_SNAP; r++) {
        for (let yy = y - r; yy <= y + r; yy++) {
          for (let xx = x - r; xx <= x + r; xx++) {
            const i = yy * width + xx
            if (xx >= 0 && xx < width && yy >= 0 && yy < height && edge[i] && !own.has(i)) return [xx, yy]
          }
        }
      }
    }
    for (let step = 1; step <= reach; step++) {
      const x = Math.round(end[0] + dx * step)
      const y = Math.round(end[1] + dy * step)
      if (x < 0 || x >= width || y < 0 || y >= height) {
        added.forEach(draw)
        break
      }
      added.push(y * width + x)
      const hit = step > EDGE_SNAP ? nearby(x, y) : undefined
      if (!hit) continue
      added.forEach(draw)
      const gap = Math.max(Math.abs(hit[0] - x), Math.abs(hit[1] - y))
      for (let s = 1; s <= gap; s++) {
        draw(Math.round(y + ((hit[1] - y) * s) / gap) * width + Math.round(x + ((hit[0] - x) * s) / gap))
      }
      break
    }
  }
}

/** Thin lines through the photo, kept even where they turn faint partway along. */
function findEdges(width: number, height: number, y: Float32Array, cb: Float32Array, cr: Float32Array) {
  const size = width * height
  const strength = new Float32Array(size)
  const across = new Int32Array(size) // offset to the neighbor on the other side of the line
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = row * width + col
      let best = 0
      for (const plane of [y, cb, cr]) {
        const weight = plane === y ? 1 : 1.5
        const dx = (weight * (plane[col < width - 1 ? i + 1 : i] - plane[col > 0 ? i - 1 : i])) / 2
        const dy = (weight * (plane[row < height - 1 ? i + width : i] - plane[row > 0 ? i - width : i])) / 2
        const g = Math.hypot(dx, dy)
        if (g <= best) continue
        best = g
        const ax = Math.abs(dx)
        const ay = Math.abs(dy)
        if (ax > 2.4 * ay) across[i] = 1
        else if (ay > 2.4 * ax) across[i] = width
        else across[i] = dx * dy > 0 ? width + 1 : width - 1
      }
      strength[i] = best
    }
  }

  // Keep only the crest of each change, so lines are one pixel wide.
  const crest = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    const s = strength[i]
    if (s < EDGE_WEAK) continue
    if (s >= (strength[i - across[i]] ?? 0) && s >= (strength[i + across[i]] ?? 0)) crest[i] = 1
  }

  // A line is a run of crest pixels that is long enough and clear somewhere along the way.
  const edge = new Uint8Array(size)
  const seen = new Uint8Array(size)
  const run = new Int32Array(size)
  const long: number[][] = []
  for (let first = 0; first < size; first++) {
    if (!crest[first] || seen[first]) continue
    let head = 0
    let tail = 0
    let strong = false
    run[tail++] = first
    seen[first] = 1
    while (head < tail) {
      const i = run[head++]
      if (strength[i] >= EDGE_STRONG) strong = true
      for (const step of [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1]) {
        const next = i + step
        if (next < 0 || next >= size || !crest[next] || seen[next]) continue
        seen[next] = 1
        run[tail++] = next
      }
    }
    if (!strong || tail < EDGE_MIN_LENGTH) continue
    for (let k = 0; k < tail; k++) {
      // Thicken by one pixel so a tap can't slip diagonally through a line.
      edge[run[k]] = 1
      edge[run[k] + 1] = 1
      edge[run[k] + width] = 1
    }
    if (tail >= EDGE_LONG * Math.min(width, height)) long.push(Array.from(run.subarray(0, tail)))
  }
  for (const line of long) extend(width, height, edge, line)
  return edge
}

export function prepare({ width, height, data }: Pixels): Prepared {
  const size = width * height
  const y = new Float32Array(size)
  const cb = new Float32Array(size)
  const cr = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    y[i] = 0.299 * r + 0.587 * g + 0.114 * b
    cb[i] = -0.169 * r - 0.331 * g + 0.5 * b
    cr[i] = 0.5 * r - 0.419 * g - 0.081 * b
  }
  const smooth = { y: blur(y, width, height), cb: blur(cb, width, height), cr: blur(cr, width, height) }
  return { width, height, ...smooth, edge: findEdges(width, height, smooth.y, smooth.cb, smooth.cr) }
}

export function findPatch(p: Prepared, tapX: number, tapY: number): Uint8Array {
  const { width, height, y, cb, cr, edge } = p
  const mask = new Uint8Array(width * height)
  const sx = Math.min(width - 1, Math.max(0, Math.floor(tapX)))
  const sy = Math.min(height - 1, Math.max(0, Math.floor(tapY)))
  const seed = sy * width + sx

  const queue = new Int32Array(width * height)
  let head = 0
  let tail = 0
  queue[tail++] = seed
  mask[seed] = 1

  const tryAdd = (from: number, to: number) => {
    if (mask[to] || (edge[to] && !edge[seed])) return
    if (Math.abs(y[to] - y[from]) > STEP_LIGHT) return
    if (Math.hypot(cb[to] - cb[from], cr[to] - cr[from]) > STEP_COLOR) return
    if (Math.abs(y[to] - y[seed]) > SEED_LIGHT) return
    if (Math.hypot(cb[to] - cb[seed], cr[to] - cr[seed]) > SEED_COLOR) return
    mask[to] = 1
    queue[tail++] = to
  }

  while (head < tail) {
    const i = queue[head++]
    const x = i % width
    if (x > 0) tryAdd(i, i - 1)
    if (x < width - 1) tryAdd(i, i + 1)
    if (i >= width) tryAdd(i, i - width)
    if (i < width * (height - 1)) tryAdd(i, i + width)
  }

  fillSpots(mask, width, height, edge)
  fillSlivers(mask, p)
  return grow(grow(mask, width, height), width, height)
}

/**
 * Marks scraps of wall that shadow lines have fenced off: small, and the same shade as the
 * marked wall a few pixels away. Anything standing alone inside the wall (a socket) is skipped.
 */
function fillSlivers(mask: Uint8Array, { width, height, y, cb, cr, edge }: Prepared) {
  const size = mask.length
  const neighbors = (i: number) => {
    const x = i % width
    return [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width].filter((n) => n >= 0 && n < size)
  }
  /** The pixels joined to a starting one that all pass a test. */
  const gather = (first: number, seen: Uint8Array, passes: (i: number) => boolean) => {
    const list = [first]
    seen[first] = 1
    for (let head = 0; head < list.length; head++) {
      for (const n of neighbors(list[head])) {
        if (seen[n] || !passes(n)) continue
        seen[n] = 1
        list.push(n)
      }
    }
    return list
  }

  // Unmarked areas that never reach the photo's border stand alone inside the wall.
  const alone = new Uint8Array(size)
  const looked = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    if (mask[i] || looked[i]) continue
    const area = gather(i, looked, (n) => !mask[n])
    const reachesBorder = area.some(
      (a) => a % width === 0 || a % width === width - 1 || a < width || a >= size - width,
    )
    if (!reachesBorder) for (const a of area) alone[a] = 1
  }

  const before = mask.slice()
  const seen = new Uint8Array(size)
  const open = (i: number) => !before[i] && !edge[i]
  for (let first = 0; first < size; first++) {
    if (!open(first) || seen[first] || alone[first]) continue
    const scrap = gather(first, seen, open)
    if (scrap.length > SPOT_MAX * size) continue
    const taken: number[] = []
    let beside = 0
    for (const i of scrap) {
      const x = i % width
      for (const [step, room] of [[-1, x], [1, width - 1 - x], [-width, Math.floor(i / width)], [width, height - 1 - Math.floor(i / width)]]) {
        let far = 1
        while (far <= Math.min(SLIVER_REACH, room) && !before[i + step * far]) far++
        if (far > Math.min(SLIVER_REACH, room)) continue
        const wall = i + step * far
        beside++
        if (Math.abs(y[wall] - y[i]) <= SLIVER_LIGHT && Math.hypot(cb[wall] - cb[i], cr[wall] - cr[i]) <= SLIVER_COLOR) taken.push(i)
        break
      }
    }
    if (beside >= scrap.length * 0.5 && taken.length >= beside * 0.8) for (const i of taken) mask[i] = 1
  }
}

/** Marks small holes with no lines in them (glare, a smudge). A socket has an outline, so it stays. */
function fillSpots(mask: Uint8Array, width: number, height: number, edge: Uint8Array) {
  const seen = new Uint8Array(mask.length)
  const hole = new Int32Array(mask.length)
  for (let first = 0; first < mask.length; first++) {
    if (mask[first] || seen[first]) continue
    let head = 0
    let tail = 0
    let spot = true
    hole[tail++] = first
    seen[first] = 1
    while (head < tail) {
      const i = hole[head++]
      const x = i % width
      const row = Math.floor(i / width)
      if (edge[i] || x === 0 || x === width - 1 || row === 0 || row === height - 1) spot = false
      for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (next < 0 || next >= mask.length || mask[next] || seen[next]) continue
        seen[next] = 1
        hole[tail++] = next
      }
    }
    if (spot && tail <= SPOT_MAX * mask.length) for (let k = 0; k < tail; k++) mask[hole[k]] = 1
  }
}

/** Widen a patch by one pixel so no thin unpainted fringe is left along edges. */
function grow(mask: Uint8Array, width: number, height: number) {
  const out = mask.slice()
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const x = i % width
    if (x > 0) out[i - 1] = 1
    if (x < width - 1) out[i + 1] = 1
    if (i >= width) out[i - width] = 1
    if (i < width * (height - 1)) out[i + width] = 1
  }
  return out
}
