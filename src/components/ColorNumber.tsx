import { useState } from "react"
import { readTyped } from "../lib/color"

type Props = { color: string; onColor: (hex: string) => void }

/** The editable Color # field. A finished number paints the walls right away. */
export default function ColorNumber({ color, onColor }: Props) {
  // What you've typed so far; empty means show the current color.
  const [draft, setDraft] = useState<string | null>(null)

  function type(text: string) {
    const read = readTyped(text)
    if (!read) return
    if ("digits" in read) return setDraft(read.digits)
    setDraft(null)
    // Typing the color that's already on the walls still counts.
    onColor(read.hex)
  }

  return (
    <input
      aria-label="Color #"
      value={draft === null ? color : "#" + draft}
      onChange={(e) => type(e.target.value)}
      // Pasting over the same number changes nothing on screen, so read the paste itself.
      onPaste={(e) => {
        e.preventDefault()
        type(e.clipboardData.getData("text"))
      }}
      // An iPhone undoes a selection made during the tap itself, so select just after.
      onFocus={(e) => {
        const field = e.target
        const was = field.value
        window.setTimeout(() => field.value === was && field.setSelectionRange(0, was.length))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="done"
      // 16px keeps an iPhone from zooming in when you tap the field.
      className="w-[104px] shrink-0 border border-line bg-background px-2 py-[7px] font-mono text-[16px] uppercase"
    />
  )
}
