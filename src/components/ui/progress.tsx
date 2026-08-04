import * as React from "react"

import { cn } from "@/lib/utils"

function Progress({
  value,
  className,
  indicatorClassName,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  value: number
  indicatorClassName?: string
  size?: "sm" | "default"
}) {
  return (
    <div
      data-slot="progress"
      data-size={size}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        "relative w-full overflow-hidden rounded-full bg-muted",
        size === "sm" ? "h-1.5" : "h-2.5",
        className
      )}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className={cn(
          "h-full rounded-full bg-primary transition-[width] duration-500 ease-out",
          indicatorClassName
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

export { Progress }
