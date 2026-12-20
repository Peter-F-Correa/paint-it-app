import { colorName } from "../data/colors"
import { cn } from "../lib/utils"
import { useHoldToRemove } from "./useHoldToRemove"

type Props = {
  saved: string[]
  current: string // the color on the walls
  onColor: (hex: string) => void
  onRemove: (hex: string) => void
}

/** Colors you kept, newest first. The × shows on mouse-over, or after pressing and holding on a phone. */
export default function SavedColors({ saved, current, onColor, onRemove }: Props) {
  const hold = useHoldToRemove("saved")

  return (
    <section aria-label="Saved colors" data-keeps-picker>
      <h2 className="pi-label mt-section mb-2">Saved colors</h2>
      {saved.length === 0 ? (
        <p className="text-muted-foreground">Colors you save show up here.</p>
      ) : (
        <div className="flex flex-wrap gap-2 pt-[6px]">
          {saved.map((hex) => (
            <div key={hex} {...hold.box(hex)} className="pi-holdable relative">
              <button
                type="button"
                aria-label={`Saved color: ${colorName(hex)} ${hex}`}
                aria-pressed={hex === current}
                title={`${colorName(hex)} ${hex}`}
                onClick={() => !hold.wasLongPress(hex) && onColor(hex)}
                {...hold.press(hex)}
                style={{ backgroundColor: hex }}
                className={cn(
                  "block size-11 cursor-pointer border border-line select-none [-webkit-touch-callout:none]",
                  hex === current && "outline-2 outline-offset-2 outline-primary outline-solid",
                )}
              />
              <button
                type="button"
                aria-label={`Remove saved color ${hex}`}
                onClick={() => {
                  hold.hide()
                  onRemove(hex)
                }}
                className={cn(
                  "pi-remove absolute -top-[6px] -right-[6px] flex size-6 cursor-pointer items-center justify-center border border-line bg-background text-[14px] leading-none before:absolute before:top-[-12px] before:right-[-12px] before:bottom-0 before:left-0 before:content-['']",
                  hold.held === hex && "pi-shown",
                )}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
