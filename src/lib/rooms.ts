// Your rooms, saved on this device.
import { RECOMMENDED, ROOM_TYPES, type RoomType } from "../data/colors"

export type Room = {
  id?: string // tells rooms apart; every room made now has one
  type: RoomType
  photo: string // the uploaded photo, as a data URL
  walls: string // packed wall mask
  patches?: string[] // each tap and stroke, so Edit walls can unmark them one at a time
  color: string // last color landed on
}

export type SavedData = {
  room: Room | null
  recent?: string[] // recently viewed color numbers, newest first, shared by all rooms
  saved?: string[] // colors you kept with Save color, newest first, shared by all rooms
  otherRooms?: Room[] // every other room, the one you used most recently first
}
export type View = "before" | "after"
export type HomeState = { data: SavedData; view: View }

export const STORAGE_KEY = "paint-it:v1"
export const RECENT_LIMIT = 20
export const MAX_ROOMS = 10

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

type Store = Pick<Storage, "getItem" | "setItem">

/** Coming back: your room in its last color, always on After. */
export function openHome(data: SavedData): HomeState {
  return { data, view: "after" }
}

/** Done on a new photo: first recommended color for the room type. Replaces the current room. */
export function finishRoom(
  type: RoomType,
  photo: string,
  walls: string,
  patches?: string[],
  recent?: string[],
  saved?: string[],
): HomeState {
  return openHome({ room: { id: newId(), type, photo, walls, patches, color: RECOMMENDED[type][0].hex }, recent, saved })
}

/** Landing on a color paints the walls, joins Recently viewed, is remembered for the room, and flips to After. */
export function landOn(state: HomeState, hex: string): HomeState {
  const { room } = state.data
  if (!room) return state
  const color = hex.toUpperCase()
  const recent = [color, ...(state.data.recent ?? []).filter((c) => c !== color)].slice(0, RECENT_LIMIT)
  return { data: { ...state.data, room: { ...room, color }, recent }, view: "after" }
}

const isHex = (color: unknown): color is string => /^#[0-9a-f]{6}$/i.test(String(color))

/** Only a complete room is worth reopening. */
function isRoom(room: unknown): room is Room {
  const r = room as Partial<Room> | null | undefined
  return (
    ROOM_TYPES.includes(r?.type as RoomType) &&
    typeof r?.photo === "string" &&
    typeof r.walls === "string" &&
    isHex(r.color)
  )
}

export function load(store: () => Store): SavedData {
  try {
    const raw = store().getItem(STORAGE_KEY)
    const data = raw ? (JSON.parse(raw) as SavedData) : null
    const recent = Array.isArray(data?.recent) ? data.recent.filter(isHex).slice(0, RECENT_LIMIT) : undefined
    const saved = Array.isArray(data?.saved) ? [...new Set(data.saved.filter(isHex).map((c) => c.toUpperCase()))] : undefined
    // Rooms saved before there were several have no id yet; give every room its own.
    const seen = new Set<string>()
    const named = (room: Room): Room => {
      const id = room.id && !seen.has(room.id) ? room.id : newId()
      seen.add(id)
      return { ...room, id }
    }
    let room = data && isRoom(data.room) ? named(data.room) : null
    let others = Array.isArray(data?.otherRooms) ? data.otherRooms.filter(isRoom).slice(0, MAX_ROOMS - 1).map(named) : []
    // If you were between rooms when you left, open the one you used last.
    if (!room && others.length) [room, ...others] = others
    return { room, otherRooms: others.length ? others : undefined, recent, saved }
  } catch {
    return { room: null }
  }
}

/** Save color: the color on the walls goes first in Saved colors. One that's already there stays put. */
export function saveColor(state: HomeState): HomeState {
  const { room, saved = [] } = state.data
  if (!room || saved.includes(room.color.toUpperCase())) return state
  return { ...state, data: { ...state.data, saved: [room.color.toUpperCase(), ...saved] } }
}

/** The × on a saved color. Recently viewed and the walls aren't touched. */
export function removeSaved(state: HomeState, hex: string): HomeState {
  const saved = (state.data.saved ?? []).filter((c) => c !== hex.toUpperCase())
  return { ...state, data: { ...state.data, saved } }
}

/** The × on a recently viewed color. Saved colors and the walls aren't touched. */
export function removeRecent(state: HomeState, hex: string): HomeState {
  const recent = (state.data.recent ?? []).filter((c) => c !== hex.toUpperCase())
  return { ...state, data: { ...state.data, recent } }
}

/** Clear all on Recently viewed. */
export function clearRecent(state: HomeState): HomeState {
  return { ...state, data: { ...state.data, recent: [] } }
}

/** Every room, the one you're on first. */
export function allRooms(data: SavedData): Room[] {
  return [...(data.room ? [data.room] : []), ...(data.otherRooms ?? [])]
}

/** The rooms of one type, the one you're on first, then the rest newest first. */
export function roomsOfType(data: SavedData, type: RoomType): Room[] {
  return allRooms(data).filter((room) => room.type === type)
}

export const isFull = (data: SavedData) => allRooms(data).length >= MAX_ROOMS

const withOthers = (data: SavedData, otherRooms: Room[]): SavedData => ({ ...data, otherRooms: otherRooms.length ? otherRooms : undefined })

/** Done on a new photo: a new room joins the others, and you're in it. Nothing happens if you already have 10. */
export function addRoom(state: HomeState, type: RoomType, photo: string, walls: string, patches?: string[]): HomeState {
  if (isFull(state.data)) return state
  const made = finishRoom(type, photo, walls, patches, state.data.recent, state.data.saved)
  const others = [...(state.data.room ? [state.data.room] : []), ...(state.data.otherRooms ?? [])]
  return openHome(withOthers(made.data, others))
}

/** Tapping a room in the room list: it opens on After, and the room you were on goes to the front of the others. */
export function switchRoom(state: HomeState, id: string): HomeState {
  const { room, otherRooms = [] } = state.data
  const chosen = otherRooms.find((r) => r.id === id)
  if (!chosen) return state
  const rest = otherRooms.filter((r) => r !== chosen)
  return openHome(withOthers({ ...state.data, room: chosen }, room ? [room, ...rest] : rest))
}

/** The dropdown: the room of that type you used most recently, or nothing if there isn't one. */
export function switchType(state: HomeState, type: RoomType): HomeState | null {
  if (state.data.room?.type === type) return state
  const chosen = state.data.otherRooms?.find((r) => r.type === type)
  return chosen?.id ? switchRoom(state, chosen.id) : null
}

/**
 * Deleting a room. If it's the one you're on, the most recent other room of that type takes its place,
 * or you're left with no room (and so Add a photo) if there isn't one. Recently viewed and Saved colors stay.
 */
export function deleteRoom(state: HomeState, id: string): HomeState {
  const { room, otherRooms = [] } = state.data
  if (room?.id === id) {
    const next = otherRooms.find((r) => r.type === room.type)
    return openHome(withOthers({ ...state.data, room: next ?? null }, otherRooms.filter((r) => r !== next)))
  }
  return { ...state, data: withOthers(state.data, otherRooms.filter((r) => r.id !== id)) }
}

/** Upload a different photo while editing a room: the room keeps its type and color, with the new photo and walls. */
export function replacePhoto(state: HomeState, photo: string, walls: string, patches?: string[]): HomeState {
  const { room } = state.data
  return room ? openHome({ ...state.data, room: { ...room, photo, walls, patches } }) : state
}

/** False when the browser won't save. */
export function save(store: () => Store, data: SavedData): boolean {
  try {
    store().setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/** Done from Edit walls: same photo and color, new walls. */
export function editWalls(state: HomeState, walls: string, patches?: string[]): HomeState {
  const { room } = state.data
  return room ? openHome({ ...state.data, room: { ...room, walls, patches } }) : state
}
