# Paint It

Plan the next color of a room: upload a photo, mark the walls, and paint them in any color with the light and shadows kept, so you can see it on your own wall before you buy the paint.

**[Try it live](https://paint-it.paint-it.workers.dev/)**

<img src="docs/screenshot-living-room.png" alt="Paint It showing a room painted in Slate Harbor, with recommended colors below" width="320">
<img src="docs/screenshot-hallway.png" alt="Paint It showing a hallway painted in Regent Blue" width="320">

*Wall edges in these screenshots were tidied by hand. In the app, tap to mark a wall, then fix edges with the brush.*

## The problem

At the paint store, you can't see how a color will look in your own room. A wrong pick costs money, and sometimes a deposit, or means living with a color you regret.

It's for anyone about to paint a room, like a renter touching up walls before moving out or a homeowner giving a room a new look.

## What it does

- Upload or snap a photo and pick the room type: kitchen, bathroom, living room, bedroom or hallway
- Tap a wall to mark it, and fix the edges with an Add and Erase brush, with undo and redo
- Repaint the walls while keeping the photo's light and shadows, and flip between Before and After
- Choose from 16 recommended colors per room type, each with a reason, or any color from a color wheel
- Save colors, revisit the last 20 you tried, and keep up to 10 rooms

## Product decisions

| What I decided | Why it matters |
|---|---|
| **Keep photos on your device.** No accounts, server or database. | Photos of your home are never uploaded, and you can try a color without signing up. |
| **Let you mark the walls, with help.** A tap selects a similar-colored patch, and a brush fixes the rest. | A working first version without an AI model. Automatic wall recognition is on the [ideas list](docs/ideas.md). |
| **Ask for the room type before the photo.** I compared three sketched first-visit flows. | The question is asked once, and the recommended colors fit the room from the start. |
| **Drop the "Try this color" button.** Letting go of the color wheel is enough. | One less tap for every color you try. |
| **Deselect the recommended swatch when you pick a custom color.** | The highlighted swatch never contradicts the color name and number on screen. |
| **Raise Recently viewed from 12 colors to 20.** Only the color is stored, not a picture. | More room to compare, at almost no storage cost. |

## How I worked

I wrote the [spec](docs/specs/archive/2026-11-22.md) first, then cut it into [five slices](docs/specs/archive/2026-11-22-slices.md), each usable on its own and checked before the next one began.

## Built with

React, TypeScript, Tailwind CSS and Vite, built with an AI coding agent. Fonts load from Google Fonts. Room photos and colors are saved in the browser's local storage.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Tests

```bash
npm test
```

runs 102 tests of the app's rules. For the 33 browser checks at phone and laptop sizes:

```bash
npx playwright install chromium
npx playwright test
```
