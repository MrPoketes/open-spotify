import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group"
import { cn } from "./class-names"
import { useSelectedPill } from "./use-selected-pill"

// shadcn/ui's Toggle Group, restyled to docs/design.md (Toggle groups): the
// options sit in one pill. A pressed option turns to the foreground color
// with heavier text, so its state shows as a change of lightness and weight,
// not of hue alone. The foreground pill behind it slides from option to
// option rather than jumping. One pill can sit under only one option, so a
// group never lets several be pressed at once.
export function ToggleGroup<Value extends string>({
  className,
  children,
  ...props
}: Omit<ToggleGroupPrimitive.Props<Value>, "multiple">) {
  const pillRef = useSelectedPill()
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={cn("relative flex w-fit gap-0.5 rounded-full bg-secondary p-0.5", className)}
      {...props}
    >
      <span
        ref={pillRef}
        aria-hidden
        className="pointer-events-none absolute inset-y-0.5 left-0 rounded-full bg-foreground opacity-0 transition-opacity duration-120 ease-out data-shown:opacity-100 data-shown:transition-[opacity,transform,width] data-shown:duration-200"
      />
      {children}
    </ToggleGroupPrimitive>
  )
}

// The label's color fades in over the pill's 200 ms slide, and out at the
// 120 ms of hover feedback. Positioning the label keeps it above the pill.
export function ToggleGroupItem({ className, ...props }: TogglePrimitive.Props) {
  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      className={cn(
        "relative inline-flex h-7 items-center justify-center rounded-full px-3 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors duration-120 ease-out not-data-pressed:hover:text-foreground data-pressed:font-semibold data-pressed:text-background data-pressed:duration-200",
        className,
      )}
      {...props}
    />
  )
}
