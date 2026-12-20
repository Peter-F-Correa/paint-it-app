// Built-in colors: five room types, 16 recommended colors each, with name, number and why.
import { hexToRgb, luminance } from "../lib/paint"

export const ROOM_TYPES = ["kitchen", "bathroom", "living room", "bedroom", "hallway"] as const
export type RoomType = (typeof ROOM_TYPES)[number]
export type PaintColor = { name: string; hex: string; why: string }

type Row = [name: string, hex: string, why: string]

const ROWS: Record<RoomType, Row[]> = {
  // The colors from the looks mockup: a cool row light to dark, then four tans and four greens.
  "living room": [
    ["Linen White", "#F4F1EA", "A soft white that makes the room feel open and lets furniture and art stand out."],
    ["Parchment", "#E9E2D3", "A gentle warm neutral that goes with wood floors and most sofas."],
    ["Pale Flax", "#D8D2C4", "A quiet greige that works with almost anything you own."],
    ["Harbor Fog", "#A7B8C2", "A soft blue-gray that stays calm in a living room's daylight and sits well next to warm wood floors."],
    ["Coastal Blue", "#7E9AA8", "A muted blue that settles the room and flatters white trim."],
    ["Slate Harbor", "#4F6B78", "A confident blue that makes light furniture pop."],
    ["Deep Slate", "#2E3D45", "A dramatic blue-gray that makes screens and shadows disappear."],
    ["Soft Black", "#1F2326", "A bold near-black that makes art and brass stand out."],
    ["Sand Dollar", "#E8D9C6", "A pale warm tone that makes evenings feel cozy."],
    ["Wheat Straw", "#D4B896", "A mellow tan that makes a north-facing room feel sunnier."],
    ["Clay", "#B98E63", "A sunbaked tone that warms up conversation corners."],
    ["Walnut", "#8C6A4F", "A rich brown that anchors a fireplace or feature wall."],
    ["Celadon", "#C9D3B8", "A light green that feels fresh and pairs well with natural textures."],
    ["Sage", "#9FAE8A", "An earthy green that feels restful and loves plants and wood."],
    ["Fern Shadow", "#6E7F5E", "A grounded green that gives depth without going dark."],
    ["Forest Floor", "#3F4A38", "A deep green that makes a big room feel intimate."],
  ],
  bedroom: [
    ["Cloud Cotton", "#F2F2EF", "A clean, soft white that makes mornings feel light."],
    ["Shell Pink", "#EFDCD6", "A faint pink that casts a flattering, warm light."],
    ["Powder Blue", "#D6E2EA", "A pale blue that is easy to fall asleep next to."],
    ["Almond Cream", "#E6D8C3", "A warm neutral that sits comfortably with white bedding."],
    ["Lilac Haze", "#CFC6D6", "A grayed lilac that feels quiet and a little dreamy."],
    ["Mint Hush", "#C5DACB", "A soft mint that cools a room that gets afternoon sun."],
    ["Sandstone", "#CDB99C", "An earthy tan that makes the room feel wrapped and warm."],
    ["Rain Cloud", "#A8B2B8", "A cool gray that stays restful from day to night."],
    ["Lavender Field", "#9C93B0", "A dusty purple that calms without feeling childish."],
    ["Dried Rose", "#B98A87", "A muted rose that glows softly by a bedside lamp."],
    ["Eucalyptus", "#8AA392", "A silvery green that reads as peaceful and natural."],
    ["Denim Dusk", "#6C85A0", "A relaxed blue that deepens nicely in the evening."],
    ["Cocoa Nest", "#8C6F60", "A soft brown that makes the bed feel like a retreat."],
    ["Deep Teal", "#2F6168", "A deep teal that looks good behind a headboard."],
    ["Plum Velvet", "#5C3F55", "A rich plum that feels intimate at night."],
    ["Midnight", "#252E45", "A near-black blue that helps the room feel dark and still."],
  ],
  kitchen: [
    ["Chalk", "#F7F6F1", "A crisp white that bounces light onto your counters."],
    ["Butter", "#F3E6B8", "A cheerful pale yellow that feels like breakfast."],
    ["Eggshell Blue", "#D3E6E6", "A light aqua that reads clean next to white cabinets."],
    ["Bone", "#E5DECF", "A warm off-white that hides small splashes better than pure white."],
    ["Pistachio", "#C9DBAE", "A fresh green that suits herbs, wood and brass."],
    ["Apricot", "#EBBE94", "A soft orange that makes the room feel friendly and warm."],
    ["Pebble", "#BFBDB5", "A mid gray that pairs well with stainless steel."],
    ["Cornflower", "#93AFD4", "A bright but gentle blue that looks great with white tile."],
    ["Celery Leaf", "#9DB07A", "A leafy green that feels lively without shouting."],
    ["Paprika", "#B9583C", "A spiced red that gives a small wall real energy."],
    ["Mustard", "#C29A33", "A bold gold that works with dark counters."],
    ["Copper Pan", "#9E6248", "A burnished brown that flatters warm metals."],
    ["Herb Garden", "#5F7355", "A deep green that makes light cabinets stand out."],
    ["Blue Enamel", "#35608C", "A classic strong blue with a vintage kitchen feel."],
    ["Aubergine", "#53394A", "A dark purple brown for a rich accent wall."],
    ["Charcoal Skillet", "#37393C", "A soft black that makes open shelves look sharp."],
  ],
  bathroom: [
    ["Porcelain", "#F5F7F6", "A bright white that keeps a small bathroom feeling bigger."],
    ["Seafoam", "#D5E9E0", "A watery green that feels clean and spa-like."],
    ["Ice Blue", "#D3E4EF", "A pale blue that suits white fixtures and chrome."],
    ["Petal", "#EBD5D3", "A soft pink that is kind to faces in the mirror."],
    ["Driftwood Pale", "#D9D0C3", "A sandy neutral that warms up white tile."],
    ["Aqua Tile", "#A8D5D3", "A clear aqua that wakes you up."],
    ["Misty Gray", "#B9C1C0", "A calm gray that hides water marks well."],
    ["Peach Clay", "#D9A58A", "A warm peach that makes a windowless room feel sunny."],
    ["Soft Fern", "#93B29A", "A gentle green that goes well with plants and wood."],
    ["Tidepool", "#5F9EA0", "A mid teal that adds color without closing the room in."],
    ["Slate", "#6F7E8C", "A cool blue gray with a stone-like feel."],
    ["Terracotta Bath", "#A8644F", "An earthy red that looks great with brass taps."],
    ["Moss", "#5C6B47", "A woodsy green for a cozy powder room."],
    ["Marine", "#274C6B", "A deep blue that makes white fixtures shine."],
    ["Dark Spruce", "#27473F", "A deep green that makes a small bathroom feel cozy and dark."],
    ["Graphite", "#33363B", "A bold near-black that gives a mirror wall drama."],
  ],
  hallway: [
    ["Paper White", "#F6F4EE", "A light white that brightens a hall with no windows."],
    ["Vanilla", "#F1E7CE", "A warm cream that makes the entry feel welcoming."],
    ["Fog", "#DEE1E2", "A pale gray that connects easily to the rooms around it."],
    ["Biscuit", "#DCCBB0", "A friendly tan that hides scuffs better than white."],
    ["Pale Sage", "#CBD5C0", "A light green that leads calmly from room to room."],
    ["Sunwashed Coral", "#E3AD9B", "A cheerful hello as you come through the door."],
    ["Mushroom", "#B5A899", "A practical neutral that forgives fingerprints."],
    ["Skylight", "#9FC0D6", "An airy blue that makes a narrow hall feel taller."],
    ["Honey", "#C99B55", "A golden tone that makes a dim passage glow."],
    ["Juniper", "#74917F", "A cool green that looks smart with framed photos."],
    ["Rust Door", "#A55D3F", "A warm rust that turns an end wall into a feature."],
    ["Pewter", "#767B80", "A sturdy gray that stands up to busy traffic."],
    ["Chestnut", "#74503F", "A deep brown that feels classic with wood floors."],
    ["Regent Blue", "#3C5578", "A deep blue that gives a hall some weight."],
    ["Bottle Green", "#2E4B3C", "A dark green that makes gallery frames stand out."],
    ["Soot", "#2E2F33", "A soft black that makes the next room feel brighter."],
  ],
}

const lightness = (hex: string) => luminance(...hexToRgb(hex))

/** Recommended colors for each room type, shown as two rows of 8, running light to dark. */
export const RECOMMENDED = Object.fromEntries(
  ROOM_TYPES.map((type) => {
    const colors = ROWS[type].map(([name, hex, why]): PaintColor => ({ name, hex, why }))
    // The living room keeps the mockup's order; the others are sorted.
    if (type !== "living room") colors.sort((a, b) => lightness(b.hex) - lightness(a.hex))
    return [type, colors]
  }),
) as Record<RoomType, PaintColor[]>

/** The color namer: a preloaded color's name when its exact number is selected. */
export function colorName(hex: string): string {
  const match = Object.values(RECOMMENDED)
    .flat()
    .find((c) => c.hex.toLowerCase() === hex.toLowerCase())
  return match ? match.name : "Custom color"
}
