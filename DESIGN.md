---
name: Paint It
colors:
  background: "#FFFFFF"
  ink: "#1E2A36"
  muted: "#6B7A89"
  line: "#D9DEE4"
  primary: "#2F6FD6"
  surface-tint: "#F3F6FB"
  toggle-track: "#EEF3FC"
typography:
  font-family: "-apple-system, 'SF Pro Display', 'SF Pro Text', Inter, sans-serif"
  code-font-family: "'IBM Plex Mono', monospace"
  logo: { font-size: 28px, font-weight: 800, letter-spacing: -0.02em }
  color-name: { font-size: 22px, font-weight: 700 }
  body: { font-size: 13px, line-height: 1.5 }
  label: { font-size: 11px, font-weight: 500, letter-spacing: 0.08em, text-transform: uppercase }
  button: { font-size: 13px, font-weight: 600 }
rounded:
  none: 0px
spacing:
  page: 28px
  section: 20px
  tight: 6px
---

# Paint It design

## Overview

A clean white canvas where your room and its colors are the only things that matter. Calm, polished and precise, with one painter's-tape blue for the things you act on. It should feel like letting your inner creative artist out, not filling in a form.

## Colors

- **Background (#FFFFFF):** pure white everywhere, so wall colors are judged against nothing. Never tint it beige, cream or gray.
- **Ink (#1E2A36):** text, the logo and its brush-tip "i". Not for large filled areas.
- **Muted (#6B7A89):** section labels, hex codes and captions. Never for anything you can click.
- **Line (#D9DEE4):** thin borders on swatches, inputs and the room dropdown. Never as a fill.
- **Primary, painter's-tape blue (#2F6FD6):** Save color, the selected Before/After state, the Room photos outline and the selected swatch ring. Only for actions and selection, never decoration or text blocks.
- **Surface tint (#F3F6FB):** the "Why [color] works here" box only.
- **Toggle track (#EEF3FC):** the unselected half of the Before/After toggle only.

Paint colors in the app (swatches, the photo) are the user's content, not part of this palette.

## Typography

Apple's SF Pro, falling back to Inter on Windows and Android. Bold for the logo and color name, regular for body text, small uppercase for section labels. Hex codes are always shown, in IBM Plex Mono.

## Logo

"Paint It" in the logo style above. The dot on the first "i" is a pointed paint-brush tip, drawn in ink at the same weight as the letters. No emoji, no second color.

## Shapes

Square corners on everything: buttons, toggle, swatches, inputs and the why-box. The room photo sits in a white Polaroid-style frame (16px sides and top, 46px bottom strip that holds the Edit walls and Full screen links), and one soft, wide shadow beneath it with a thin pale-gray line (#E4E1DC) along its bottom edge, as in the looks mockup. That frame is the only shadow in the app. Nothing ever sits on top of the photo.

## Icons

Almost none. Words do the work ("Room photos", "Save color"). If an icon is needed, use a thin line icon in ink.

## Layout notes

- Logo top left, room dropdown top right. On a phone the row sits close to the top of the screen (3px of page margin above it); on a laptop it keeps the usual 28px.
- Before/After toggle on the left under the photo, Room photos on the same row on the right.
- Save color is a small button at the right end of the selected color's name and number row, so it sits next to the color it saves. It reads Saved, grayed, when that color is already saved. The color picker has its own Save color, and the one on the row is hidden while the picker is open.
- Recently viewed is a carousel of the room photo in each color tried, with the color name and hex code on one line under it. Every wall is fully painted, edge to edge, in that color. Only the floor, the trim (crown molding at the top, baseboards at the bottom), the windows, the ceiling and any furniture stay as uploaded.

## Do's and don'ts

- Do keep the photo the biggest thing on the screen, fully uncovered.
- Do show the color name and hex code together wherever a color is selected.
- Do use the tinted box for the "why" text, and plain white everywhere else.
- Don't use cream, beige or off-white backgrounds.
- Don't add gradients, glows or shadows beyond the photo frame. (The rainbow bar in "Select your own color" is a tool, not decoration, so it stays.)
- Don't round corners or turn sections into grids of identical rounded cards.
- Don't use purple or indigo, or a second accent color.
- Don't use emoji as icons or in the logo.
- Don't put filters, buttons or labels over the photo. The one exception is Full screen, when the photo leaves no empty space: its small Before/After and × may sit over it briefly, then fade out.
