# Paint It

Plan the next color of a room: upload a photo, mark the walls, and paint them in any color with the light and shadows kept. Runs in the browser.

## Commands
- Start dev server: `npm run dev`
- Run checks: `npm test`
- Browser checks (phone + laptop screenshots into `.shots/`): `npx playwright test`
- Live at: https://paint-it.paint-it.workers.dev (Cloudflare Workers, config in `wrangler.jsonc`)
- Analytics is added to the built app only when `CF_ANALYTICS_TOKEN` is set in `.env.local` (kept out of git). Without it, the build has no analytics.
- Ship updates as a candidate first: `npx wrangler versions upload`, check its preview link, then `npx wrangler versions deploy`. Never `npx wrangler deploy` straight to live.

## Key docs (read before building)
- Product terms and goals: `CONTEXT.md`
- Visual design (colors, fonts, spacing): `DESIGN.md`
- Stack choices: `docs/stack.md`
- Finished specs live in `docs/specs/archive/`; a new feature's spec goes in `docs/specs/`

## Key files
- `src/App.tsx` decides which screen shows, remembers your current room, and saves after every change.
- `src/lib/rooms.ts` holds the rules (20 recent colors, 10 rooms, no duplicates, deleting rooms) and is the only place that reads or writes browser storage.
- `src/lib/paint.ts` repaints the walls while keeping light and shadows.
- `src/lib/wallFinder.ts` and `src/lib/walls.ts` find wall patches from a tap, and handle the brush, undo and saving of marks.
- `src/data/colors.ts` has the five room types, the 80 recommended colors with names, and the "Custom color" naming.
- `src/components/Home.tsx` is the main screen, with the color picker and Full screen inside it.
- `src/index.css` is where the DESIGN.md colors and fonts are set.

## Working habits
- The app lives in `src/`.
- Check screens in Playwright at phone (390px) and laptop (1280px) widths, with zero console errors.
- Save a git checkpoint after each completed slice or refining change.
- Push to GitHub (`git push`) when wrapping up a work session, after shipping an update, or when I ask for a backup. Not after every checkpoint.
