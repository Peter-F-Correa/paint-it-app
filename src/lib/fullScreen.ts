// Where the Full screen controls go, so they stay off the photo when there's room.

export type Layout = {
  width: number // the photo, as large as the screen allows
  height: number
  controls: "bars" | "sides" | "over" // above and below, in the right-hand gap, or on the photo
}

const BAR = 52 // empty strip needed above and below
const SIDE = 70 // empty strip needed beside

export function fullScreenLayout(screenWidth: number, screenHeight: number, photoWidth: number, photoHeight: number): Layout {
  const scale = Math.min(screenWidth / photoWidth, screenHeight / photoHeight)
  const width = Math.round(photoWidth * scale)
  const height = Math.round(photoHeight * scale)
  const controls = (screenHeight - height) / 2 >= BAR ? "bars" : (screenWidth - width) / 2 >= SIDE ? "sides" : "over"
  return { width, height, controls }
}
