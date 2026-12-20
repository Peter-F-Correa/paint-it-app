import { test, expect } from "@playwright/test"

const widths = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1280, height: 800 },
]

for (const w of widths) {
  test(`home screen at ${w.name} width`, async ({ page }) => {
    const errors: string[] = []
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
    page.on("pageerror", (e) => errors.push(e.message))

    await page.setViewportSize({ width: w.width, height: w.height })
    await page.goto("/")
    await expect(page.getByLabel("Paint It")).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow, "nothing sticks out sideways").toBe(false)

    await page.screenshot({ path: `.shots/home-${w.name}.png`, fullPage: true })
    expect(errors, "no console errors").toEqual([])
  })
}

test("the logo sits close to the top of a phone screen, with the usual margin on a laptop", async ({ page }) => {
  const gap = async () => (await page.getByLabel("Paint It").boundingBox())!.y
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  expect(await gap()).toBeLessThanOrEqual(6)
  await page.setViewportSize({ width: 1280, height: 800 })
  expect(await gap()).toBeGreaterThanOrEqual(26)
})

test("the logo's brush tip is fully on screen on every screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const tipTop = () => page.evaluate(() => document.querySelector("h1 svg")!.getBoundingClientRect().top)
  const logoTop = () => page.evaluate(() => document.querySelector("h1")!.getBoundingClientRect().top)
  await page.goto("/")
  // Add a photo (no dropdown yet).
  expect(await tipTop()).toBeGreaterThanOrEqual(-0.5) // the same as on the main screen
  const first = await logoTop()
  // Mark your walls (no dropdown either).
  await page.getByRole("button", { name: "Kitchen", exact: true }).click()
  await page.locator("input[type=file]").setInputFiles("docs/references/empty-room.png")
  await expect(page.getByRole("heading", { name: "Mark your walls" })).toBeVisible()
  expect(await tipTop()).toBeGreaterThanOrEqual(-0.5) // the same as on the main screen
  expect(await logoTop()).toBe(first)
  // Home (with the dropdown): the logo hasn't moved.
  await page.locator("canvas").click({ position: { x: 100, y: 80 } })
  await page.getByRole("button", { name: "Done", exact: true }).click()
  await expect(page.getByRole("button", { name: "Room photos" })).toBeVisible()
  expect(await tipTop()).toBeGreaterThanOrEqual(-0.5) // the same as on the main screen
  expect(await logoTop()).toBe(first)
})
