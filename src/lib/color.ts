// The color wheel and Color # field: turning a touch or some typing into a color number.
import { hexToRgb } from "./paint"

export type Hsv = { h: number; s: number; v: number } // hue 0-360, strength 0-1, light 0-1

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(Math.min(k, 4 - k, 1), 0)) * 255)
  }
  return "#" + [5, 3, 1].map((n) => channel(n).toString(16).padStart(2, "0")).join("").toUpperCase()
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const spread = max - Math.min(r, g, b)
  let h = 0
  if (spread) h = max === r ? ((g - b) / spread) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4
  return { h: (h * 60 + 360) % 360, s: max ? spread / max : 0, v: max }
}

/** Degrees clockwise from 12 o'clock. */
const angle = (x: number, y: number) => ((Math.atan2(y, x) * 180) / Math.PI + 90 + 360) % 360

/** A touch on the round wheel (x, y from its center) picks the color and how strong it is. */
export function onWheel(color: Hsv, x: number, y: number, radius: number): Hsv {
  return { ...color, h: angle(x, y), s: Math.min(1, Math.hypot(x, y) / radius) }
}

/** A touch on the ring picks light or dark: darkest at the top, lightest at the bottom, either side. */
export function onRing(color: Hsv, x: number, y: number): Hsv {
  const a = angle(x, y)
  return { ...color, v: (a <= 180 ? a : 360 - a) / 180 }
}

/** What's left of typing or pasting once everything that can't be in a color number is gone. */
export function cleanTyped(text: string): string {
  return text.replace(/[^0-9a-f]/gi, "").slice(0, 6).toUpperCase()
}

/**
 * What the Color # field makes of its new text: a finished number, the digits so far,
 * or nothing, meaning leave the field as it was. Pasted words don't count as digits.
 */
export function readTyped(text: string): { hex: string } | { digits: string } | null {
  const trimmed = text.trim()
  const found = trimmed.match(/(?:^|#|0x|[^0-9a-z#])([0-9a-f]{6})(?![0-9a-z])/i)
  if (found) return { hex: "#" + found[1].toUpperCase() }
  const digits = trimmed.replace(/^(#|0x)/i, "")
  return /^[0-9a-f]{0,5}$/i.test(digits) ? { digits: digits.toUpperCase() } : null
}

/** A finished color number, or nothing if it isn't one yet. */
export function typedHex(text: string): string | null {
  const digits = cleanTyped(text)
  return digits.length === 6 ? "#" + digits : null
}
