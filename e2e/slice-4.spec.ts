import { test, expect, type Page } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 874 },
  { name: "laptop", width: 1280, height: 800 },
]

async function startRoom(page: Page) {
  await page.goto("/")
  await page.getByRole("button", { name: "Living room" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  const box = (await page.locator("canvas").boundingBox())!
  await page.locator("canvas").click({ position: { x: box.width * 0.5, y: box.height * 0.4 } })
  await page.getByRole("button", { name: "Done" }).click()
}

for (const w of widths) {
  test(`save favorite colors at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    const shot = async (step: string) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, "nothing sticks out sideways").toBe(false)
      await page.screenshot({ path: `.shots/slice4-${step}-${w.name}.png`, fullPage: true })
    }
    const saved = page.getByRole("region", { name: "Saved colors" }).getByRole("button", { name: /^Saved color:/ })
    const recent = page.getByRole("region", { name: "Recently viewed" }).getByRole("button", { name: /^Recently viewed:/ })
    const field = page.getByRole("textbox", { name: "Color #" })
    const saveButton = page.getByRole("button", { name: "Save color", exact: true })
    // The same button says Saved once the color on the walls is already in Saved colors.
    const savedButton = page.getByRole("button", { name: "Saved", exact: true })
    const saveOrSaved = page.getByRole("button", { name: /^(Save color|Saved)$/ })
    const swatch = (name: string) => page.getByRole("button", { name, exact: true })

    await page.setViewportSize({ width: w.width, height: w.height })
    await startRoom(page)
    await expect(page.getByText("Colors you save show up here.")).toBeVisible()
    await expect(saved).toHaveCount(0)

    // Only Save color adds, newest first.
    await swatch("Harbor Fog #A7B8C2").click()
    await expect(saved).toHaveCount(0)
    await saveButton.click()
    await expect(saved).toHaveCount(1)
    await swatch("Sage #9FAE8A").click()
    await saveButton.click()
    await expect(saved).toHaveCount(2)
    await expect(saved.first()).toHaveAccessibleName("Saved color: Sage #9FAE8A")
    await expect(saved.nth(1)).toHaveAccessibleName("Saved color: Harbor Fog #A7B8C2")

    // The blue ring shows wherever the color on the walls appears: recommended, saved and recently viewed.
    const ring = (target: ReturnType<Page["locator"]>) => target.evaluate((el) => getComputedStyle(el).outlineStyle)
    await expect(swatch("Sage #9FAE8A")).toHaveAttribute("aria-pressed", "true")
    await expect(saved.first()).toHaveAttribute("aria-pressed", "true")
    await expect(recent.first()).toHaveAttribute("aria-pressed", "true")
    expect(await ring(recent.first().locator("img"))).toBe("solid")
    expect(await ring(swatch("Sage #9FAE8A"))).toBe("solid")
    expect(await ring(saved.first())).toBe("solid")
    await expect(recent.nth(1)).toHaveAttribute("aria-pressed", "false")
    expect(await ring(recent.nth(1).locator("img"))).toBe("none")

    // Saving the same color again isn't offered: the button says Saved and does nothing.
    await expect(savedButton).toBeDisabled()
    await expect(saveButton).toHaveCount(0)
    await savedButton.click({ force: true })
    await expect(saved).toHaveCount(2)

    // Save color is the only one on the Home screen, at the right of the selected color's name and number.
    await expect(saveOrSaved).toHaveCount(1)
    const row = (await page.locator("[data-selected-color]").boundingBox())!
    const button = (await saveOrSaved.boundingBox())!
    const column = (await page.locator("main").boundingBox())!
    expect(button.y).toBeGreaterThanOrEqual(row.y - 1)
    expect(button.y + button.height).toBeLessThanOrEqual(row.y + row.height + 1)
    expect(Math.round(button.x + button.width)).toBe(Math.round(column.x + column.width))
    expect(button.width).toBeLessThan(column.width / 3)
    await shot("saved")

    // After a refresh they're still there, in the same order.
    await page.reload()
    await expect(saved).toHaveCount(2)
    await expect(saved.first()).toHaveAccessibleName("Saved color: Sage #9FAE8A")

    // Tapping a saved color paints the walls, joins Recently viewed, and stays saved.
    await saved.nth(1).click()
    await expect(field).toHaveValue("#A7B8C2")
    await expect(savedButton).toBeDisabled()
    await expect(page.getByText("Why Harbor Fog works here")).toBeVisible()
    await expect(recent.first()).toHaveAccessibleName("Recently viewed: Harbor Fog #A7B8C2")
    await expect(saved).toHaveCount(2)
    await expect(saved.nth(1)).toHaveAttribute("aria-pressed", "true")
    // A custom color rings only where it is: recently viewed, not recommended.
    await field.fill("#6CB8F4")
    await expect(recent.first()).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("button", { name: /^Harbor Fog #A7B8C2$/ })).toHaveAttribute("aria-pressed", "false")
    await expect(saved.nth(1)).toHaveAttribute("aria-pressed", "false")
    await saved.nth(1).click()

    // Removing one: × on mouse-over, no confirm, Recently viewed untouched.
    const before = await recent.count()
    await saved.first().hover()
    const remove = page.getByRole("button", { name: "Remove saved color #9FAE8A" })
    await expect(remove).toBeVisible()
    await remove.click()
    await expect(saved).toHaveCount(1)
    await expect(recent).toHaveCount(before)
    // Harbor Fog is on the walls and still saved, so the button still says Saved. Landing on Sage, which was removed, offers Save color again.
    await expect(savedButton).toBeDisabled()
    await swatch("Sage #9FAE8A").click()
    await expect(saveButton).toBeEnabled()
    await page.reload()
    await expect(saved).toHaveCount(1)

    // Recently viewed: × on mouse-over removes one color, Clear all empties it, and saved colors stay.
    const heldBefore = await recent.count()
    await recent.first().hover()
    const thumbnail = page.getByRole("region", { name: "Recently viewed" }).getByRole("button", { name: /^Remove recently viewed color/ }).first()
    await expect(thumbnail).toBeVisible()
    const gone = await thumbnail.getAttribute("aria-label")
    await thumbnail.click()
    await expect(recent).toHaveCount(heldBefore - 1)
    await expect(page.getByRole("button", { name: gone! })).toHaveCount(0)
    await expect(saved).toHaveCount(1)
    await page.reload()
    await expect(recent).toHaveCount(heldBefore - 1)
    await page.getByRole("button", { name: "Clear all" }).click()
    await expect(recent).toHaveCount(0)
    await expect(page.getByText("Colors you try show up here.")).toBeVisible()
    await expect(page.getByRole("button", { name: "Clear all" })).toHaveCount(0)
    await expect(saved).toHaveCount(1)
    await expect(field).toHaveValue(/^#[0-9A-F]{6}$/)
    await page.reload()
    await expect(recent).toHaveCount(0)

    // The color picker has its own Save color, and a saved color can be tapped with it open.
    await page.getByRole("button", { name: "Select your own color" }).click()
    await field.fill("#6CB8F4")
    // With the picker open, its Save color is the only one on screen.
    await expect(saveButton).toHaveCount(1)
    await expect(page.getByRole("group", { name: "Color picker" }).getByRole("button", { name: "Save color" })).toBeVisible()
    await page.getByRole("group", { name: "Color picker" }).getByRole("button", { name: "Save color" }).click()
    await expect(saved).toHaveCount(2)
    await expect(saved.first()).toHaveAccessibleName("Saved color: Custom color #6CB8F4")
    await saved.nth(1).click()
    await expect(page.getByRole("group", { name: "Color picker" })).toBeVisible()
    await expect(field).toHaveValue("#A7B8C2")
    await page.getByRole("button", { name: "Close color picker" }).click()
    await expect(saveOrSaved).toBeVisible()
    await shot("picker")
    expect(errors, "no console errors").toEqual([])
  })
}

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 874 } })

  test("a long press shows the ×, and letting go doesn't tap the color", async ({ page }) => {
    await startRoom(page)
    await page.getByRole("button", { name: "Harbor Fog #A7B8C2", exact: true }).tap()
    await page.getByRole("button", { name: "Save color", exact: true }).tap()
    await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).tap()
    const square = page.getByRole("button", { name: "Saved color: Harbor Fog #A7B8C2" })
    const remove = page.getByRole("button", { name: "Remove saved color #A7B8C2" })
    await expect(remove).toHaveCSS("opacity", "0")

    // Press and hold, then let go.
    const press = (type: string) => square.dispatchEvent(type, { pointerType: "touch", isPrimary: true, pointerId: 7, bubbles: true })
    await press("pointerdown")
    await page.waitForTimeout(700)
    await press("pointerup")
    await square.dispatchEvent("click")
    await expect(remove).toHaveCSS("opacity", "1")
    await expect(page.getByRole("textbox", { name: "Color #" })).toHaveValue("#9FAE8A")

    // Touching somewhere else puts it away; a short tap on the square still paints.
    await page.getByText("Saved colors", { exact: true }).tap()
    await expect(remove).toHaveCSS("opacity", "0")
    await square.tap()
    await expect(page.getByRole("textbox", { name: "Color #" })).toHaveValue("#A7B8C2")

    // Press and hold, then tap the ×.
    await press("pointerdown")
    await page.waitForTimeout(700)
    await press("pointerup")
    await remove.tap()
    await expect(page.getByRole("region", { name: "Saved colors" }).getByRole("button", { name: /^Saved color:/ })).toHaveCount(0)
  })
})

test.describe("on a phone, Recently viewed", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 874 } })

  test("a long press on a thumbnail shows its ×, at the top right of the thumbnail", async ({ page }) => {
    await startRoom(page)
    await page.getByRole("button", { name: "Harbor Fog #A7B8C2", exact: true }).tap()
    await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).tap()
    const thumbnail = page.getByRole("button", { name: "Recently viewed: Harbor Fog #A7B8C2" })
    const remove = page.getByRole("button", { name: "Remove recently viewed color #A7B8C2" })
    await expect(remove).toHaveCSS("opacity", "0")

    const press = (type: string) => thumbnail.dispatchEvent(type, { pointerType: "touch", isPrimary: true, pointerId: 9, bubbles: true })
    await press("pointerdown")
    await page.waitForTimeout(700)
    await press("pointerup")
    await thumbnail.dispatchEvent("click")
    await expect(remove).toHaveCSS("opacity", "1")
    // Letting go after the long press didn't paint it.
    await expect(page.getByRole("textbox", { name: "Color #" })).toHaveValue("#9FAE8A")

    // It sits at the top right of its thumbnail.
    const card = (await thumbnail.boundingBox())!
    const x = (await remove.boundingBox())!
    expect(x.x + x.width).toBeGreaterThan(card.x + card.width - 12)
    expect(x.y).toBeLessThan(card.y + 12)
    await page.screenshot({ path: ".shots/slice5-recent-hold-phone.png", fullPage: true })

    await remove.tap()
    await expect(page.getByRole("button", { name: /^Recently viewed:/ })).toHaveCount(1)
  })
})

test("Recently viewed: the ring leaves room for the color name and number", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 874 })
  await startRoom(page)
  await page.getByRole("button", { name: "Sage #9FAE8A", exact: true }).click()
  const card = page.getByRole("button", { name: "Recently viewed: Sage #9FAE8A" })
  const picture = (await card.locator("img").boundingBox())!
  const caption = (await card.locator("span").first().boundingBox())!
  // The ring is 2px wide and sits 2px out, so the text should start at least 4px below the picture.
  expect(caption.y - (picture.y + picture.height)).toBeGreaterThanOrEqual(6)
  await card.scrollIntoViewIfNeeded()
  await page.screenshot({ path: ".shots/slice4-ring-caption.png", clip: { x: 0, y: (await card.boundingBox())!.y - 30, width: 390, height: 190 } })
})
