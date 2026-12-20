import { test, expect, type Page } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1280, height: 800 },
]

/** Drag on the color wheel, given as shares of its width from the middle. */
async function dragWheel(page: Page, from: [number, number], to: [number, number], release = true) {
  const wheel = page.getByRole("application")
  await wheel.scrollIntoViewIfNeeded()
  const box = (await wheel.boundingBox())!
  const at = ([x, y]: [number, number]) => ({ x: box.x + box.width * (0.5 + x), y: box.y + box.height * (0.5 + y) })
  await page.mouse.move(at(from).x, at(from).y)
  await page.mouse.down()
  await page.mouse.move(at(to).x, at(to).y, { steps: 6 })
  if (release) await page.mouse.up()
}

const picture = (page: Page) => page.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL())

for (const w of widths) {
  test(`try any color at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    const shot = async (step: string) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, "nothing sticks out sideways").toBe(false)
      await page.screenshot({ path: `.shots/slice3-${step}-${w.name}.png` })
    }
    const recent = page.getByRole("region", { name: "Recently viewed" }).getByRole("button", { name: /^Recently viewed:/ })
    const field = page.getByRole("textbox", { name: "Color #" })
    const picker = page.getByRole("group", { name: "Color picker" })

    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")
    await page.getByRole("button", { name: "Living room" }).click()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    const box = (await page.locator("canvas").boundingBox())!
    await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
    await page.getByRole("button", { name: "Done" }).click()
    await expect(page.getByText("Colors you try show up here.")).toBeVisible()
    await shot("home")

    await page.getByRole("button", { name: "Select your own color" }).click()
    await expect(picker).toBeVisible()
    const before = await picture(page)
    // Dragging repaints the walls, but only the color you let go on is kept.
    await dragWheel(page, [0.2, 0], [-0.1, 0.2], false)
    expect(await picture(page)).not.toBe(before)
    await expect(recent).toHaveCount(0)
    await page.mouse.up()
    await expect(recent).toHaveCount(1)
    await expect(page.getByText("Why Linen White works here")).toBeHidden()
    await expect(page.getByText("Custom color", { exact: true })).toBeVisible()
    await shot("picker")

    // The ring changes light and dark.
    const wheelColor = await field.inputValue()
    await dragWheel(page, [0.46, 0], [0.4, -0.22])
    await expect(field).not.toHaveValue(wheelColor)
    await expect(recent).toHaveCount(2)

    // Typing a number paints the walls and counts.
    await field.fill("#76a160")
    await expect(field).toHaveValue("#76A160")
    await expect(recent).toHaveCount(3)
    await expect(recent.first()).toHaveAccessibleName("Recently viewed: Custom color #76A160")

    // Tapping an older color repaints and keeps the picker open.
    await recent.nth(2).click()
    await expect(picker).toBeVisible()
    await expect(recent).toHaveCount(3)
    await expect(recent.nth(1)).toHaveAccessibleName("Recently viewed: Custom color #76A160")
    await shot("recent")

    await page.getByRole("button", { name: "Close color picker" }).click()
    await expect(picker).toBeHidden()
    await page.getByRole("button", { name: "Select your own color" }).click()
    await page.getByLabel("Paint It").click()
    await expect(picker).toBeHidden()

    // Typing on the Home screen works too, and a recommended number gets its name and ring back.
    await field.fill("A7B8C2")
    await expect(page.getByText("Why Harbor Fog works here")).toBeVisible()
    await expect(page.getByRole("button", { name: "Harbor Fog #A7B8C2", exact: true })).toHaveAttribute("aria-pressed", "true")
    await field.fill("12")
    await field.blur()
    await expect(field).toHaveValue("#A7B8C2")

    // A recommended color can be tapped with the picker open, and it stays open.
    await page.getByRole("button", { name: "Select your own color" }).click()
    await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).scrollIntoViewIfNeeded()
    await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).click()
    await expect(picker).toBeVisible()
    await expect(page.getByText("Why Sage works here")).toBeVisible()
    await expect(field).toHaveValue("#9FAE8A")
    await expect(recent.first()).toHaveAccessibleName("Recently viewed: Sage #9FAE8A")
    await page.getByRole("button", { name: "Close color picker" }).click()
    await expect(picker).toBeHidden()

    // Typing the color already on the walls still counts, so Before flips to After.
    await page.getByRole("button", { name: "Before", exact: true }).click()
    await field.fill("")
    await field.pressSequentially("A7B8C2")
    await expect(page.getByRole("button", { name: "After", exact: true })).toHaveAttribute("aria-pressed", "true")

    // A refresh keeps the color and the list, with the picker closed.
    await page.getByRole("button", { name: "Select your own color" }).click()
    await page.reload()
    await expect(recent).toHaveCount(5)
    await expect(field).toHaveValue("#A7B8C2")
    await expect(picker).toBeHidden()
    await page.getByRole("button", { name: "Select your own color" }).scrollIntoViewIfNeeded()
    await shot("after-refresh")
    expect(errors, "no console errors").toEqual([])
  })
}

test("each screen opens at the top, even after scrolling to the bottom of the last one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto("/")
  await page.getByRole("button", { name: "Living room" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.getByRole("button", { name: "Done" }).click()

  const atTop = () => page.evaluate(() => scrollY)
  // Home to Room photos.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  expect(await atTop()).toBeGreaterThan(100)
  await page.getByRole("button", { name: "Room photos" }).click()
  await expect(page.getByRole("button", { name: "Upload photo" })).toBeVisible()
  expect(await atTop()).toBe(0)
  // The room list to Add a photo.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.getByRole("button", { name: "Upload photo" }).click()
  await expect(page.getByText("Which room are you painting?")).toBeVisible()
  expect(await atTop()).toBe(0)

  // Back to Home.
  await page.getByRole("button", { name: "Current photo" }).click()
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
  expect(await atTop()).toBe(0)

  // Home to Edit walls, and back.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.locator(".pi-frame").hover()
  await page.getByRole("button", { name: "Edit walls" }).click({ force: true })
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible()
  expect(await atTop()).toBe(0)
})

test("on a short phone the open picker is clear of the photo", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 548 })
  await page.goto("/")
  await page.getByRole("button", { name: "Bedroom" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.getByRole("button", { name: "Done" }).click()
  await page.getByRole("button", { name: "Select your own color" }).click()
  await page.screenshot({ path: ".shots/slice3-short-phone.png" })
  const photo = (await page.locator(".pi-frame").boundingBox())!
  const wheel = (await page.getByRole("application").boundingBox())!
  expect(wheel.y).toBeGreaterThanOrEqual(photo.y + photo.height)
  // The frame is as thin below as above.
  const frame = await page.locator(".pi-frame").evaluate((f) => {
    const style = getComputedStyle(f)
    return [style.paddingTop, style.paddingBottom]
  })
  expect(frame[1]).toBe(frame[0])
})

test("opening the picker on a custom color leaves its name visible under the photo", async ({ page }) => {
  // An iPhone-sized screen.
  await page.setViewportSize({ width: 390, height: 874 })
  await page.goto("/")
  await page.getByRole("button", { name: "Living room" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.getByRole("button", { name: "Done" }).click()
  await page.getByRole("textbox", { name: "Color #" }).fill("#EFC900")
  await expect(page.getByText("Custom color", { exact: true }).first()).toBeVisible()
  await page.getByRole("button", { name: "Select your own color" }).click()
  const frame = (await page.locator(".pi-frame").boundingBox())!
  const name = (await page.getByText("Custom color", { exact: true }).first().boundingBox())!
  expect(name.y).toBeGreaterThanOrEqual(frame.y + frame.height)
  // Nothing to tap by accident: Before/After and Room photos wait until the picker is closed.
  await expect(page.getByRole("button", { name: "Before", exact: true })).toBeHidden()
  await expect(page.getByRole("button", { name: "Room photos" })).toBeHidden()
  expect(Math.round(name.y - (frame.y + frame.height))).toBeGreaterThanOrEqual(8)
  expect(Math.round(name.y - (frame.y + frame.height))).toBeLessThanOrEqual(16)
  const field = (await page.getByRole("textbox", { name: "Color #" }).boundingBox())!
  expect(field.y + field.height).toBeLessThanOrEqual(874)
  // Tapping a recommended color with the picker open lines up the Recommended heading under the photo.
  await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).click()
  await expect(page.getByText("Why Sage works here")).toBeVisible()
  const framed = (await page.locator(".pi-frame").boundingBox())!
  const heading = (await page.getByText("Recommended for a living room").boundingBox())!
  expect(heading.y).toBeGreaterThanOrEqual(framed.y + framed.height)
  expect(Math.round(heading.y - (framed.y + framed.height))).toBeGreaterThanOrEqual(8)
  expect(Math.round(heading.y - (framed.y + framed.height))).toBeLessThanOrEqual(16)
  const clear = (await page.getByRole("textbox", { name: "Color #" }).boundingBox())!
  expect(clear.y + clear.height).toBeLessThanOrEqual(874)
  await page.getByRole("button", { name: "Close color picker" }).click()
  await expect(page.getByRole("button", { name: "Before", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
})
