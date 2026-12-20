// A small picture of a room painted in its last color, for the room list.
import { readPixels } from "./photo"
import { repaint, shading, shrink } from "./paint"
import type { Room } from "./rooms"
import { unpackMask } from "./walls"

const made = new Map<string, Promise<string>>()

export function roomThumbnail(room: Room): Promise<string> {
  const key = `${room.id}|${room.color}|${room.walls}|${room.photo.length}`
  let picture = made.get(key)
  if (!picture) {
    picture = paintRoom(room)
    // Don't keep a failure around: a photo that can't be opened gets another try next time.
    picture.catch(() => made.delete(key))
    made.set(key, picture)
  }
  return picture
}

async function paintRoom(room: Room): Promise<string> {
  const photo = await readPixels(room.photo)
  const small = shrink(photo, unpackMask(room.walls, photo.width * photo.height), 240)
  const pixels = repaint(small.photo, shading(small.photo, small.mask), room.color)
  const canvas = document.createElement("canvas")
  canvas.width = small.photo.width
  canvas.height = small.photo.height
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(pixels), canvas.width, canvas.height), 0, 0)
  return canvas.toDataURL("image/jpeg", 0.85)
}
