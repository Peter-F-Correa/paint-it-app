// Reading photos in the browser.
import type { Pixels } from "./wallFinder"

const MAX_SIDE = 1000 // big enough to look sharp, small enough to save on this device
const MIN_SIDE = 600 // tiny photos are enlarged so they're big enough to tap

function draw(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d", { willReadFrequently: true })!
  // A see-through image sits on white, not black.
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, width, height)
  context.drawImage(source, 0, 0, width, height)
  return { canvas, context }
}

/** Shrinks an uploaded photo and turns it into something we can save. */
export async function readUpload(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const longest = Math.max(bitmap.width, bitmap.height)
  const scale = Math.min(MAX_SIDE, Math.max(MIN_SIDE, longest)) / longest
  const size = (side: number) => Math.max(1, Math.round(side * scale))
  const { canvas } = draw(bitmap, size(bitmap.width), size(bitmap.height))
  bitmap.close()
  return canvas.toDataURL("image/jpeg", 0.82)
}

export function readPixels(photo: string): Promise<Pixels> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const { context } = draw(image, image.naturalWidth, image.naturalHeight)
      resolve(context.getImageData(0, 0, image.naturalWidth, image.naturalHeight))
    }
    image.onerror = () => reject(new Error("photo"))
    image.src = photo
  })
}
