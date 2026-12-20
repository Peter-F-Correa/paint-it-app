import type { View } from "../lib/rooms"
import { cn } from "../lib/utils"

type Props = { view: View; onView: (view: View) => void; stacked?: boolean }

export default function BeforeAfter({ view, onView, stacked }: Props) {
  return (
    <div className={cn("flex bg-toggle-track p-[3px]", stacked && "flex-col")} role="group" aria-label="Before or after">
      {(["before", "after"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={view === option}
          onClick={() => onView(option)}
          className={cn("pi-button px-[18px] py-[6px] text-[12px] text-primary", stacked && "px-3", view === option && "bg-primary text-white")}
        >
          {option === "before" ? "Before" : "After"}
        </button>
      ))}
    </div>
  )
}
