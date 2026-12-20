import { test, expect, type Page } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1280, height: 800 },
]

/** Where a spot on the photo is on screen, given as a share of its width and height. */
async function spot(page: Page, x: number, y: number) {
  const canvas = page.locator("canvas").first()
  await canvas.scrollIntoViewIfNeeded()
  const box = (await canvas.boundingBox())!
  return { x: box.x + box.width * x, y: box.y + box.height * y }
}

async function drag(page: Page, from: [number, number], to: [number, number]) {
  const a = await spot(page, ...from)
  const b = await spot(page, ...to)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 8 })
  await page.mouse.up()
}

/** A fingerprint of what the photo currently shows. */
const picture = (page: Page) => page.locator("canvas").first().evaluate((c: HTMLCanvasElement) => c.toDataURL())

for (const w of widths) {
  test(`fix up walls and see them full screen at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    const shot = async (step: string) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, "nothing sticks out sideways").toBe(false)
      await page.screenshot({ path: `.shots/slice2-${step}-${w.name}.png` })
    }
    const button = (name: string) => page.getByRole("button", { name, exact: true })

    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")

    // Cancel on a new photo drops it.
    await button("Living room").click()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
    await button("Cancel").click()
    await expect(button("Upload or take a photo")).toBeVisible()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")

    await expect(button("Undo")).toBeDisabled()
    const blank = await picture(page)
    await button("Add").click()
    await drag(page, [0.3, 0.3], [0.7, 0.3])
    const oneStroke = await picture(page)
    expect(oneStroke).not.toBe(blank)
    await drag(page, [0.3, 0.6], [0.7, 0.6])
    const twoStrokes = await picture(page)
    await shot("add")

    await button("Undo").click()
    expect(await picture(page)).toBe(oneStroke)
    await button("Redo").click()
    expect(await picture(page)).toBe(twoStrokes)

    // Clear all starts over in one step, and Undo brings it all back.
    await button("Clear all").click()
    expect(await picture(page)).toBe(blank)
    await expect(button("Done")).toBeDisabled()
    await expect(button("Clear all")).toBeDisabled()
    await button("Undo").click()
    expect(await picture(page)).toBe(twoStrokes)

    await button("Erase").click()
    await drag(page, [0.5, 0.2], [0.5, 0.7])
    expect(await picture(page)).not.toBe(twoStrokes)
    await shot("erase")
    await button("Done").click()
    await expect(page.getByText("Why Linen White works here")).toBeVisible()
    const saved = await picture(page)

    // Edit walls: the links appear on mouse-over (laptop) or after a tap (phone).
    const reveal = async () => {
      if (w.name === "laptop") await page.locator(".pi-frame").hover()
      else await page.locator("canvas").first().click()
      await expect(page.locator(".pi-links")).toHaveCSS("opacity", "1")
    }
    await reveal()
    await shot("links")
    await button("Edit walls").click()
    await expect(button("Done")).toBeEnabled()
    await expect(button("Undo")).toBeDisabled()
    await button("Erase").click()
    await drag(page, [0.2, 0.3], [0.8, 0.3])
    await button("Cancel").click()
    expect(await picture(page)).toBe(saved)

    await reveal()
    await button("Edit walls").click()
    await button("Add").click()
    await drag(page, [0.2, 0.85], [0.8, 0.85])
    await button("Done").click()
    const edited = await picture(page)
    expect(edited).not.toBe(saved)
    await page.reload()
    await expect(page.locator("canvas")).toBeVisible()
    await expect.poll(() => picture(page)).toBe(edited)

    await reveal()
    await button("Full screen").click()
    const full = page.getByRole("dialog", { name: "Full screen" })
    await expect(full).toBeVisible()
    await shot("full")
    await full.getByRole("button", { name: "Before", exact: true }).click()
    await expect(full.getByRole("button", { name: "Before", exact: true })).toHaveAttribute("aria-pressed", "true")
    await page.setViewportSize({ width: w.height, height: w.width })
    await page.mouse.move(100, 100)
    await shot("full-turned")
    await full.getByRole("button", { name: "Close full screen" }).click()
    await expect(full).toBeHidden()
    expect(errors, "no console errors").toEqual([])
  })
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true })

test("full screen controls fade when they're over the photo, and come back on a tap", async ({ page }) => {
  // A screen the same shape as the photo, so there's no empty space beside it.
  await page.setViewportSize({ width: 738, height: 1301 }) // tablet-sized, the same tall shape as the photo
  await page.goto("/")
  await page.getByRole("button", { name: "Bedroom" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const a = await spot(page, 0.5, 0.4)
  await page.mouse.click(a.x, a.y)
  await page.getByRole("button", { name: "Done" }).click()
  await page.locator("canvas").tap()
  await page.getByRole("button", { name: "Full screen" }).click()
  const close = page.getByRole("button", { name: "Close full screen" }).locator("..")
  await expect(close).toHaveCSS("opacity", "1")
  await expect(close).toHaveCSS("opacity", "0", { timeout: 6000 })
  await page.mouse.click(200, 200)
  await expect(close).toHaveCSS("opacity", "1")
  // A tap where a faded button sits only brings the controls back.
  await expect(close).toHaveCSS("opacity", "0", { timeout: 6000 })
  const x = (await page.getByRole("button", { name: "Close full screen" }).boundingBox())!
  await page.touchscreen.tap(x.x + 10, x.y + 10)
  await expect(close).toHaveCSS("opacity", "1")
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeHidden()
})
})

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test("stays upright: turned sideways, it asks you to turn back", async ({ page }) => {
    await page.goto("/")
    const message = page.getByText("Turn your phone upright")
    await expect(message).toBeHidden()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(message).toBeVisible()
    await page.screenshot({ path: ".shots/sideways-phone.png" })
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(message).toBeHidden()
    await expect(page.getByRole("button", { name: "Upload or take a photo" })).toBeVisible()
  })
})
