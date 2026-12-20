import { test, expect, type Page } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 874 },
  { name: "laptop", width: 1280, height: 800 },
]

/** From the room-type question or the room list, pick a type, add a photo and mark a wall. */
async function newRoom(page: Page, type: string) {
  await page.getByRole("button", { name: type, exact: true }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
}

/** Home to the room list to Add a photo. */
async function uploadNew(page: Page) {
  await page.getByRole("button", { name: "Room photos" }).click()
  await page.getByRole("button", { name: "Upload photo" }).click()
}

const rows = (page: Page) => page.getByRole("listitem")

for (const w of widths) {
  test(`keep several rooms at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    const shot = async (step: string) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, "nothing sticks out sideways").toBe(false)
      await page.screenshot({ path: `.shots/slice5-${step}-${w.name}.png`, fullPage: true })
    }
    const field = page.getByRole("textbox", { name: "Color #" })
    const recent = page.getByRole("region", { name: "Recently viewed" }).getByRole("button", { name: /^Recently viewed:/ })
    const dropdown = page.getByLabel("Room type")

    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")

    // Kitchen A, painted a custom color.
    await newRoom(page, "Kitchen")
    await field.fill("#6CB8F4")
    await expect(recent).toHaveCount(1)

    // Room photos opens the room list: this room, ringed, with Upload photo at the top.
    await page.getByRole("button", { name: "Room photos" }).click()
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page).first().getByRole("button").first()).toHaveAttribute("aria-pressed", "true")
    await shot("list-one")
    // Current photo (outlined) is at the left of Upload photo (solid), the same size.
    const keepButton = page.getByRole("button", { name: "Current photo" })
    const uploadButton = page.getByRole("button", { name: "Upload photo" })
    const keepBox = (await keepButton.boundingBox())!
    const uploadBox = (await uploadButton.boundingBox())!
    const column = (await page.locator("main").boundingBox())!
    expect(keepBox.x + keepBox.width).toBeLessThanOrEqual(uploadBox.x)
    expect(Math.abs(keepBox.y - uploadBox.y)).toBeLessThan(2)
    expect(Math.abs(keepBox.width - uploadBox.width)).toBeLessThan(2)
    expect(Math.abs(keepBox.height - uploadBox.height)).toBeLessThan(2)
    expect(Math.round(keepBox.x)).toBe(Math.round(column.x))
    expect(Math.round(uploadBox.x + uploadBox.width)).toBe(Math.round(column.x + column.width))
    const look = (button: typeof keepButton) => button.evaluate((el) => { const s = getComputedStyle(el); return { fill: s.backgroundColor, text: s.color, border: s.borderTopWidth } })
    expect((await look(uploadButton)).fill).toBe("rgb(47, 111, 214)")
    expect((await look(keepButton)).fill).toBe("rgba(0, 0, 0, 0)")
    expect((await look(keepButton)).text).toBe("rgb(47, 111, 214)")
    expect((await look(keepButton)).border).toBe("1px")

    // Upload photo goes to Add a photo, with the kitchen already chosen.
    await page.getByRole("button", { name: "Upload photo" }).click()
    await expect(page.getByRole("button", { name: "Kitchen", exact: true })).toHaveAttribute("aria-pressed", "true")

    // Cancel on a new photo returns to the room you were on.
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    await page.getByRole("button", { name: "Cancel", exact: true }).click()
    await expect(field).toHaveValue("#6CB8F4")

    // Kitchen B: two photos of the same kitchen are two rooms, and it starts on the first kitchen color.
    await uploadNew(page)
    await newRoom(page, "Kitchen")
    await expect(field).not.toHaveValue("#6CB8F4")
    const kitchenBColor = await field.inputValue()

    // The room list shows both, each in its last color, the current room first.
    await page.getByRole("button", { name: "Room photos" }).click()
    await expect(rows(page)).toHaveCount(2)
    await expect(rows(page).nth(0).getByRole("button").first()).toHaveAttribute("aria-pressed", "true")
    await expect(rows(page).nth(1).getByRole("button").first()).toHaveAttribute("aria-label", /#6CB8F4$/)
    await expect(rows(page).nth(1).locator("img")).toHaveAttribute("src", /^data:image\/jpeg/)
    await shot("list-two")

    // Tap the other room to switch: it remembers its color, and so does coming back after a refresh.
    await rows(page).nth(1).getByRole("button").first().click()
    await expect(field).toHaveValue("#6CB8F4")
    await page.reload()
    await expect(field).toHaveValue("#6CB8F4")
    await expect(recent).toHaveCount(1)

    // The dropdown: a type with no rooms asks for a photo; Current photo goes back.
    await dropdown.selectOption("bedroom")
    await expect(page.getByRole("button", { name: "Bedroom", exact: true })).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: "Current photo" }).click()
    await expect(field).toHaveValue("#6CB8F4")
    await expect(dropdown).toHaveValue("kitchen")

    // Add a bedroom, then the room list shows only bedrooms.
    await dropdown.selectOption("bedroom")
    await newRoom(page, "Bedroom")
    await page.getByRole("button", { name: "Room photos" }).click()
    await expect(rows(page)).toHaveCount(1)
    // The dropdown on the room list shows another type's rooms without leaving it.
    await dropdown.selectOption("kitchen")
    await expect(rows(page)).toHaveCount(2)
    await dropdown.selectOption("hallway")
    await expect(rows(page)).toHaveCount(0)
    await expect(page.getByText("No hallway photos yet.")).toBeVisible()
    await dropdown.selectOption("bedroom")
    await page.getByRole("button", { name: "Current photo" }).click()

    // Back to kitchens through the dropdown: the one you used most recently.
    await dropdown.selectOption("kitchen")
    await expect(field).toHaveValue("#6CB8F4")

    // Deleting asks first. Keep it changes nothing.
    const before = await recent.count()
    await page.getByRole("button", { name: "Room photos" }).click()
    await rows(page).nth(1).getByRole("button", { name: /^Delete this kitchen photo/ }).click()
    const confirm = page.getByRole("alertdialog")
    await expect(confirm).toContainText("Delete this room?")
    await expect(confirm).toContainText("The photo and its marked walls will be gone. Your saved and recently viewed colors stay.")
    await shot("confirm")
    await confirm.getByRole("button", { name: "Keep it" }).click()
    await expect(confirm).toBeHidden()
    await expect(rows(page)).toHaveCount(2)

    // Delete the other kitchen from the list: Recently viewed is untouched.
    await rows(page).nth(1).getByRole("button", { name: /^Delete this kitchen photo/ }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click()
    await expect(rows(page)).toHaveCount(1)
    await page.getByRole("button", { name: "Current photo" }).click()
    await expect(recent).toHaveCount(before)

    // Delete room in Mark your walls deletes the room you're on: no other kitchen, so Add a photo.
    await page.locator(".pi-frame").hover()
    await page.getByRole("button", { name: "Edit walls" }).click({ force: true })
    await page.getByRole("button", { name: "Delete room" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click()
    await expect(page.getByText("Which room are you painting?")).toBeVisible()
    await expect(page.getByRole("button", { name: "Kitchen", exact: true })).toHaveAttribute("aria-pressed", "true")
    // The bedroom is still there, and so are the saved and recently viewed lists.
    await dropdown.selectOption("bedroom")
    await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
    await expect(recent).toHaveCount(before)
    await page.reload()
    await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
    expect(kitchenBColor).toMatch(/^#[0-9A-F]{6}$/)
    expect(errors, "no console errors").toEqual([])
  })
}

test("an 11th room asks you to delete one first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await newRoom(page, "Kitchen")
  // Nine more kitchens, the same photo, in the saved data.
  await page.evaluate(() => {
    const key = "paint-it:v1"
    const data = JSON.parse(localStorage.getItem(key)!)
    data.otherRooms = Array.from({ length: 9 }, (_, n) => ({ ...data.room, id: `extra${n}`, color: "#A7B8C2" }))
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()

  await page.getByRole("button", { name: "Room photos" }).click()
  await expect(rows(page)).toHaveCount(10)
  await page.getByRole("button", { name: "Upload photo" }).click()
  await expect(page.getByRole("alert")).toHaveText("You have 10 rooms. Delete one first.")
  await expect(page.getByText("Which room are you painting?")).toBeHidden()
  await page.screenshot({ path: ".shots/slice5-full-phone.png", fullPage: true })

  // Picking a type with no rooms through the dropdown gets the same answer, and no upload.
  await page.getByLabel("Room type").selectOption("bedroom")
  await expect(rows(page)).toHaveCount(0)
  await page.getByLabel("Room type").selectOption("kitchen")
  await page.getByRole("button", { name: "Current photo" }).click()
  await page.getByLabel("Room type").selectOption("hallway")
  await expect(page.getByRole("alert")).toHaveText("You have 10 rooms. Delete one first.")
  await expect(page.getByRole("button", { name: "Upload or take a photo" })).toBeDisabled()

  // Delete one and there's room again.
  await page.getByRole("button", { name: "Current photo" }).click()
  await page.getByRole("button", { name: "Room photos" }).click()
  await rows(page).nth(3).getByRole("button", { name: /^Delete this kitchen photo/ }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click()
  await expect(rows(page)).toHaveCount(9)
  await page.getByRole("button", { name: "Upload photo" }).click()
  await expect(page.getByText("Which room are you painting?")).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("on a phone the delete confirm fits and Escape means Keep it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto("/")
  await newRoom(page, "Bathroom")
  await page.getByRole("button", { name: "Room photos" }).click()
  await page.getByRole("button", { name: /^Delete this bathroom photo/ }).click()
  const box = (await page.getByRole("alertdialog").boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("alertdialog")).toBeHidden()
  await expect(rows(page)).toHaveCount(1)
})

test("Add a photo follows the dropdown", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await newRoom(page, "Kitchen")
  await page.getByLabel("Room type").selectOption("bathroom")
  await expect(page.getByRole("button", { name: "Bathroom", exact: true })).toHaveAttribute("aria-pressed", "true")
  await page.getByLabel("Room type").selectOption("hallway")
  await expect(page.getByRole("button", { name: "Hallway", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: "Bathroom", exact: true })).toHaveAttribute("aria-pressed", "false")
})

test("switching rooms opens the new room with the color picker closed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await newRoom(page, "Kitchen")
  await uploadNew(page)
  await newRoom(page, "Bedroom")
  await page.getByRole("button", { name: "Select your own color" }).click()
  await expect(page.getByRole("group", { name: "Color picker" })).toBeVisible()
  await page.getByLabel("Room type").selectOption("kitchen")
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
  await expect(page.getByRole("group", { name: "Color picker" })).toBeHidden()
})

test("a saved photo that can't be opened is dropped, and you land in your other room", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await newRoom(page, "Kitchen")
  await page.evaluate(() => {
    const key = "paint-it:v1"
    const data = JSON.parse(localStorage.getItem(key)!)
    data.otherRooms = [{ ...data.room, id: "broken", photo: "data:image/jpeg;base64,AAAA" }]
    ;[data.room, data.otherRooms[0]] = [data.otherRooms[0], data.room]
    data.otherRooms = [data.otherRooms[0]]
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  // The broken kitchen was the current one; it goes, and the good kitchen is there.
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
  await page.getByRole("button", { name: "Room photos" }).click()
  await expect(rows(page)).toHaveCount(1)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("paint-it:v1")!))
  expect(stored.room.id).not.toBe("broken")
  expect(stored.otherRooms ?? []).toHaveLength(0)
})

test("the full message has a way to the rooms you could delete", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await newRoom(page, "Kitchen")
  await page.evaluate(() => {
    const key = "paint-it:v1"
    const data = JSON.parse(localStorage.getItem(key)!)
    data.otherRooms = Array.from({ length: 9 }, (_, n) => ({ ...data.room, id: `extra${n}` }))
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await page.getByLabel("Room type").selectOption("hallway")
  await page.getByRole("button", { name: "See my rooms" }).click()
  await expect(rows(page)).toHaveCount(10)
})

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 874 } })

  test("tapping outside the delete box only closes it", async ({ page }) => {
    await page.goto("/")
    await newRoom(page, "Kitchen")
    await page.evaluate(() => {
      const key = "paint-it:v1"
      const data = JSON.parse(localStorage.getItem(key)!)
      data.otherRooms = Array.from({ length: 6 }, (_, n) => ({ ...data.room, id: `extra${n}` }))
      localStorage.setItem(key, JSON.stringify(data))
    })
    await page.reload()
    await page.getByRole("button", { name: "Room photos" }).tap()
    await expect(rows(page)).toHaveCount(7)
    const deleteButtons = rows(page).getByRole("button", { name: /^Delete this kitchen photo/ })
    await deleteButtons.nth(0).tap()
    const dialog = page.getByRole("alertdialog")
    await expect(dialog).toBeVisible()
    // Tap the × of a room that isn't covered by the box.
    const box = (await dialog.boundingBox())!
    let target = -1
    for (let n = 1; n < 7 && target < 0; n++) {
      const b = (await deleteButtons.nth(n).boundingBox())!
      const y = b.y + b.height / 2
      if (y < box.y - 4 || y > box.y + box.height + 4) target = n
    }
    expect(target).toBeGreaterThan(0)
    const b = (await deleteButtons.nth(target).boundingBox())!
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
    await expect(dialog).toBeHidden()
    await expect(rows(page)).toHaveCount(7)
  })
})

for (const w of widths) {
  test(`upload a different photo while marking walls at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")
    // On Mark your walls, Use a different photo picks a different photo to mark.
    const upload = page.getByRole("button", { name: "Use a different photo" })
    const done = page.getByRole("button", { name: "Done", exact: true })
    const storedPhoto = () => page.evaluate(() => JSON.parse(localStorage.getItem("paint-it:v1")!).room.photo as string)

    // On a new photo: swapping starts the marking over on the new photo, same room type.
    await page.getByRole("button", { name: "Kitchen", exact: true }).click()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    const first = (await page.locator("canvas").boundingBox())!
    await page.locator("canvas").click({ position: { x: first.width * 0.5, y: first.height * 0.4 } })
    await expect(done).toBeEnabled()
    await expect(upload).toBeVisible()
    // It sits at the far left of the row with Clear all, which stays at the far right.
    const clear = (await page.getByRole("button", { name: "Clear all" }).boundingBox())!
    const up = (await upload.boundingBox())!
    const column = (await page.locator("main").boundingBox())!
    expect(Math.abs(up.y - clear.y)).toBeLessThan(20)
    expect(up.x).toBeLessThan(clear.x)
    expect(Math.round(up.x)).toBe(Math.round(column.x))
    expect(Math.round(clear.x + clear.width)).toBe(Math.round(column.x + column.width))
    // It looks like Clear all: plain underlined text of the same size, no border.
    const look = (target: typeof upload) => target.evaluate((el) => { const s = getComputedStyle(el); return [s.fontSize, s.fontWeight, s.textDecorationLine, s.borderTopWidth, s.color] })
    expect(await look(upload)).toEqual(await look(page.getByRole("button", { name: "Clear all" })))
    // No empty space above them in Tap mode: they sit right under the tool buttons.
    const tools = (await page.getByRole("button", { name: "Undo" }).boundingBox())!
    expect(up.y - (tools.y + tools.height)).toBeLessThan(16)
    await page.screenshot({ path: `.shots/slice5-upload-tap-${w.name}.png`, fullPage: true })
    await page.getByRole("button", { name: "Add", exact: true }).click()
    await page.screenshot({ path: `.shots/slice5-upload-add-${w.name}.png`, fullPage: true })
    await page.getByRole("button", { name: "Tap", exact: true }).click()

    await page.locator("input[type=file]").setInputFiles("docs/references/entryway.png")
    await expect(done).toBeDisabled()
    await expect(page.locator("canvas")).toBeVisible()
    const second = (await page.locator("canvas").boundingBox())!
    expect(Math.abs(second.width / second.height - first.width / first.height)).toBeGreaterThan(0.05)
    await expect(page.getByText("Kitchen", { exact: true })).toBeVisible()
    await page.locator("canvas").click({ position: { x: second.width * 0.5, y: second.height * 0.4 } })
    await done.click()
    await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
    const entryway = await storedPhoto()

    // While editing a room: Cancel keeps the old photo, Done replaces it and keeps the color.
    const field = page.getByRole("textbox", { name: "Color #" })
    await field.fill("#6CB8F4")
    const reveal = async () => {
      await page.locator(".pi-frame").hover()
      await page.getByRole("button", { name: "Edit walls" }).click({ force: true })
    }
    await reveal()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    await expect(done).toBeDisabled()
    await page.getByRole("button", { name: "Cancel", exact: true }).click()
    expect(await storedPhoto()).toBe(entryway)
    await reveal()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    await expect(done).toBeDisabled()
    await expect(page.locator("canvas")).toBeVisible()
    const swapped = (await page.locator("canvas").boundingBox())!
    await page.locator("canvas").click({ position: { x: swapped.width * 0.5, y: swapped.height * 0.4 } })
    await done.click()
    expect(await storedPhoto()).not.toBe(entryway)
    await expect(field).toHaveValue("#6CB8F4")
    await page.getByRole("button", { name: "Room photos" }).click()
    await expect(rows(page)).toHaveCount(1)
    expect(errors, "no console errors").toEqual([])
  })
}

test("a file that isn't a photo says so and keeps what you were marking", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await page.getByRole("button", { name: "Kitchen", exact: true }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") })
  await expect(page.getByRole("alert")).toHaveText("That photo couldn’t be opened. Try a JPG or PNG.")
  await expect(page.getByRole("button", { name: "Done", exact: true })).toBeEnabled()
})
