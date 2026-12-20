// The painter: repaints marked walls, keeping the photo's light and shadows.
import type { Pixels } from "./wallFinder"

const TO_LINEAR = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

function toSrgb(c: number) {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055
  return Math.round(v * 255)
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function luminance(r: number, g: number, b: number) {
  return 0.2126 * TO_LINEAR[r] + 0.7152 * TO_LINEAR[g] + 0.0722 * TO_LINEAR[b]
}

/** The wall's brightest light, ignoring the top 1% so one glare spot doesn't dim everything. */
function brightest(light: Float32Array, mask: Uint8Array) {
  const values = light.filter((_, i) => mask[i]).sort()
  return values.length ? values[Math.floor((values.length - 1) * 0.99)] : 1
}

const LEVELS = 4095

/** How lit each wall pixel is, worked out once so trying colors stays quick. 0 means not a wall. */
export function shading(photo: Pixels, mask: Uint8Array): Uint16Array {
  const { data } = photo
  const light = new Float32Array(mask.length)
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) light[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
  }
  const max = brightest(light, mask) || 1
  const shade = new Uint16Array(mask.length)
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) shade[i] = 1 + Math.round(Math.min(1, light[i] / max) * LEVELS)
  }
  return shade
}

export function repaint(photo: Pixels, shade: Uint16Array, hex: string): Uint8ClampedArray {
  const out = new Uint8ClampedArray(photo.data)
  const linear = hexToRgb(hex).map((c) => TO_LINEAR[c])
  // The brightest spot gets the swatch exactly; shadows are darker in the same proportion.
  const ramp = new Uint8Array((LEVELS + 1) * 3)
  for (let level = 0; level <= LEVELS; level++) {
    for (let c = 0; c < 3; c++) ramp[level * 3 + c] = toSrgb(linear[c] * (level / LEVELS))
  }
  for (let i = 0; i < shade.length; i++) {
    if (!shade[i]) continue
    const at = (shade[i] - 1) * 3
    out[i * 4] = ramp[at]
    out[i * 4 + 1] = ramp[at + 1]
    out[i * 4 + 2] = ramp[at + 2]
  }
  return out
}

export function paint(photo: Pixels, mask: Uint8Array, hex: string): Uint8ClampedArray {
  return repaint(photo, shading(photo, mask), hex)
}

/** A smaller copy of the photo and its walls, for the Recently viewed thumbnails. */
export function shrink(photo: Pixels, mask: Uint8Array, maxWidth: number): { photo: Pixels; mask: Uint8Array } {
  const scale = Math.min(1, maxWidth / photo.width)
  const width = Math.max(1, Math.round(photo.width * scale))
  const height = Math.max(1, Math.round(photo.height * scale))
  const data = new Uint8ClampedArray(width * height * 4)
  const small = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = Math.floor(y / scale) * photo.width + Math.floor(x / scale)
      data.set(photo.data.subarray(from * 4, from * 4 + 4), (y * width + x) * 4)
      small[y * width + x] = mask[from]
    }
  }
  return { photo: { width, height, data }, mask: small }
}

/** The light blue tint shown only while marking walls. */
export function tint(photo: Pixels, mask: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(photo.data)
  const blue = [135, 190, 255]
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    for (let c = 0; c < 3; c++) out[i * 4 + c] = out[i * 4 + c] * 0.45 + blue[c] * 0.55
  }
  return out
}
