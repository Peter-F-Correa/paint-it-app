import { test, expect, type Page } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1280, height: 800 },
]

async function fits(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow, "nothing sticks out sideways").toBe(false)
}

/** Tap a spot on the photo, given as a share of its width and height. */
async function tap(page: Page, x: number, y: number) {
  const canvas = page.locator("canvas")
  const box = (await canvas.boundingBox())!
  await canvas.click({ position: { x: box.width * x, y: box.height * y } })
}

for (const w of widths) {
  test(`paint a wall at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))
    const shot = async (step: string) => {
      await fits(page)
      await page.screenshot({ path: `.shots/slice1-${step}-${w.name}.png`, fullPage: true })
    }

    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")
    await shot("add")

    await expect(page.getByRole("button", { name: "Upload or take a photo" })).toBeDisabled()
    await page.getByRole("button", { name: "Living room" }).click()
    await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")

    const done = page.getByRole("button", { name: "Done" })
    await expect(done).toBeDisabled()
    await tap(page, 0.5, 0.4)
    await expect(done).toBeEnabled()
    await tap(page, 0.5, 0.4)
    await expect(done).toBeDisabled()
    await tap(page, 0.5, 0.4)
    await shot("mark")
    await done.click()

    await expect(page.getByText("Why Linen White works here")).toBeVisible()
    await shot("home-first")

    await page.getByRole("button", { name: "Before", exact: true }).click()
    await shot("home-before")
    await page.getByRole("button", { name: /^Harbor Fog/ }).click()
    await expect(page.getByRole("button", { name: "After", exact: true })).toHaveAttribute("aria-pressed", "true")
    await shot("home-painted")

    await page.getByRole("button", { name: "Before", exact: true }).click()
    await page.reload()
    await expect(page.getByText("Harbor Fog", { exact: true })).toBeVisible()
    await expect(page.getByRole("paragraph").filter({ hasText: "#A7B8C2" })).toBeVisible()
    await expect(page.getByRole("button", { name: "After", exact: true })).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator("canvas")).toBeVisible()

    await page.getByRole("button", { name: "Room photos" }).click()
    await page.getByRole("button", { name: "Current photo" }).click()
    await expect(page.getByText("Harbor Fog", { exact: true })).toBeVisible()

    // Picking another room type asks for a photo of that room, with the type already chosen.
    await page.getByLabel("Room type").selectOption("kitchen")
    await expect(page.getByRole("button", { name: "Kitchen" })).toHaveAttribute("aria-pressed", "true")
    await shot("add-again")
    await page.getByRole("button", { name: "Current photo" }).click()
    await expect(page.getByLabel("Room type")).toHaveValue("living room")
    expect(errors, "no console errors").toEqual([])
  })
}

test("says so when the browser won't save", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("blocked")
    }
  })
  await page.goto("/")
  await page.getByRole("button", { name: "Hallway" }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  await tap(page, 0.5, 0.4)
  await page.getByRole("button", { name: "Done" }).click()
  await expect(page.getByText("This couldn’t be saved on this device.")).toBeVisible()
})
