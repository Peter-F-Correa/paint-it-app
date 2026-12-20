# Stack: Paint It

- Presentation: React, with Tailwind and shadcn, following DESIGN.md
- Logic: JavaScript, running in the browser
- Data: the browser's storage (your rooms with their photo and marked walls, saved colors with their numbers, recently viewed colors)
- Build: Vite
- Save: git, backed up on GitHub
- Host: Cloudflare

## What Paint It needs from it
Upload or snap a room photo, pick the room type, tap the walls to mark them and fix the edges with a brush, then paint them in any color (recommended, from the picker, saved, or recently viewed) with the light and shadows kept, and flip between before and after with the Before/After toggle.
A full color picker you can move freely, with the color number next to it changing as you go, and the selected color's name and number shown below the Before/After toggle.
The Paint It logo shows on screen. A save color button adds the selected color, with its number, to saved colors.
The five room types, the colors that suit each with their why (shown only while a recommended color is selected), and each color's name and number come built into the app.
Saved colors (newest first) and recently viewed colors (newest on the left) are remembered on this device.

## Past the line (possible future scope)
- Finding the walls automatically, working around furniture by itself: needs AI working inside the app
- An AI model that recognizes walls, so a tap leaves ceilings, toilets and fixtures alone: needs AI working inside the app
- Spotting which room is in the photo automatically: needs AI working inside the app
- Paint brands' real catalogs and prices, kept up to date: needs the app to fetch new information by itself
- Closest paint match from Sherwin-Williams, Behr and Benjamin Moore for any color: needs a list of each brand's colors and codes (check what the brands allow us to copy, or fetch it live, which needs a server)
- Sharing a project with a roommate or partner: needs accounts and a database that both of you can reach
